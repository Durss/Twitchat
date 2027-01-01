<template>
	<PollRenderer
		v-if="poll && parameters"
		:open="show"
		:showTimer="parameters.showTimer && poll.duration_s > 0"
		:showLabels="parameters.showLabels"
		:showPercent="parameters.showPercent"
		:showVoters="parameters.showVotes"
		:showVotes="false"
		:showWinner="showWinner"
		:title="parameters.showTitle ? poll.title : ''"
		:duration="poll.duration_s * 1000"
		:startedAt="poll.started_at"
		:resultDuration_s="parameters.resultDuration_s"
		:placement="parameters.placement"
		:mode="listMode ? 'list' : 'line'"
		:entries="poll.choices"
		:pollId="poll.id"
		:contentVisible="contentVisible"
		:platform="showPlatform ? poll.platform : undefined"
		:currentPollIndex="currentPollIndex"
	/>
</template>

<script setup lang="ts">
import { useOverlayConnector } from "@/composables/useOverlayConnector";
import type TwitchatEvent from "@/events/TwitchatEvent";
import type { PollOverlayParamStoreData } from "@/store/poll/storePoll";
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import PublicAPI from "@/utils/PublicAPI";
import Utils from "@/utils/Utils";
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import PollRenderer from "./poll/PollRenderer.vue";

interface PollSlot {
	poll: TwitchatDataTypes.MessagePollData;
	/**
	 * has poll ended ?
	 */
	ended: boolean;
	/**
	 * The higher the index, the longer this poll hasn't been displayed
	 */
	lastShownIndex: number;
}

const show = ref(false);
const contentVisible = ref(true);
const showWinner = ref(false);
const showPlatform = ref(false);
const currentPollIndex = ref("");
const poll = ref<TwitchatDataTypes.MessagePollData | null>(null);
const parameters = ref<PollOverlayParamStoreData>({
	showTitle: true,
	listMode: true,
	listModeOnlyMore2: true,
	showLabels: false,
	showPercent: false,
	showVotes: false,
	showTimer: true,
	showOnlyResult: false,
	resultDuration_s: 5,
	placement: "bl",
});

let parametersReceived: boolean = false;
/**
 * Known polls by order of appearance.
 * Ended ones are kept until their result has been displayed.
 */
let pollSlots: PollSlot[] = [];
/**
 * Poll on screen, or being closed
 */
let currentPollSlot: PollSlot | null = null;
/**
 * true if current poll is showing its result
 */
let currentIsResult: boolean = false;
/**
 * true once the current poll has been displayed long enough
 */
let currentExpired: boolean = false;
/**
 * Incremented each time a poll is displayed, to find the least recently displayed one
 */
let displayCount: number = 0;
let slotTimeout: number = -1;
let transitioning: boolean = false;
let refreshPending: boolean = false;

const listMode = computed<boolean>(() => {
	return (
		parameters.value.listMode &&
		(!parameters.value.listModeOnlyMore2 ||
			(parameters.value.listModeOnlyMore2 && poll.value!.choices.length > 2))
	);
});

useOverlayConnector(requestInfo);

onMounted(() => {
	PublicAPI.instance.broadcast("ON_POLLS_OVERLAY_PRESENCE");

	PublicAPI.instance.addEventListener("ON_POLL_PROGRESS", onUpdatePoll);
	PublicAPI.instance.addEventListener("ON_POLL_OVERLAY_CONFIGS", onUpdateParams);
	PublicAPI.instance.addEventListener("GET_POLLS_OVERLAY_PRESENCE", onRequestPresence);
});

onBeforeUnmount(() => {
	clearTimeout(slotTimeout);
	PublicAPI.instance.removeEventListener("ON_POLL_PROGRESS", onUpdatePoll);
	PublicAPI.instance.removeEventListener("ON_POLL_OVERLAY_CONFIGS", onUpdateParams);
	PublicAPI.instance.removeEventListener("GET_POLLS_OVERLAY_PRESENCE", onRequestPresence);
});

function onRequestPresence(): void {
	PublicAPI.instance.broadcast("ON_POLLS_OVERLAY_PRESENCE");
}

function requestInfo(): void {
	PublicAPI.instance.broadcast("GET_POLLS_OVERLAY_CONFIGS");
}

/**
 * Called by main app with the full list of overlays
 */
function onUpdatePoll(e: TwitchatEvent<"ON_POLL_PROGRESS">): void {
	const polls = e.data?.polls ?? [];
	for (const p of polls) {
		const slot = pollSlots.find((s) => s.poll.id === p.id);
		if (slot) {
			slot.poll = p;
			slot.ended = false;
		} else {
			pollSlots.push({ poll: p, ended: false, lastShownIndex: 0 });
		}
	}
	for (const slot of pollSlots) {
		if (!polls.some((p) => p.id === slot.poll.id)) slot.ended = true;
	}

	// overlay's parameters not received yet, put data aside
	// onUpdatePoll() will be called by onUpdateParams() afterwards
	if (!parametersReceived) requestInfo();
	void refresh();
}

function onUpdateParams(e: TwitchatEvent<"ON_POLL_OVERLAY_CONFIGS">): void {
	parameters.value = e.data.parameters;
	parametersReceived = true;
	void refresh();
}

/**
 * Picks the poll that should be on screen.
 * Also forgets ended polls if results aren't displayed.
 */
function pickNextPoll(): { slot: PollSlot; asResult: boolean } | null {
	if (parameters.value.resultDuration_s <= 0) {
		pollSlots = pollSlots.filter((s) => !s.ended);
	}

	const displayed =
		currentPollSlot && pollSlots.includes(currentPollSlot) ? currentPollSlot : null;
	// Leave the result on screen until its duration is over, or turn
	// the displayed poll into its result if it just ended
	if (displayed?.ended) return { slot: displayed, asResult: true };

	// Results have priority over running polls
	const result = pollSlots.find((s) => s.ended);
	if (result) return { slot: result, asResult: true };

	if (parameters.value.showOnlyResult) return null;
	if (displayed && !currentExpired) return { slot: displayed, asResult: false };

	// Least recently displayed poll, so they all get their turn
	let next: PollSlot | null = null;
	for (const slot of pollSlots) {
		if (!next || slot.lastShownIndex < next.lastShownIndex) next = slot;
	}
	return next ? { slot: next, asResult: false } : null;
}

/**
 * Starts the display timer of the given poll
 */
function startSlot(slot: PollSlot, asResult: boolean): void {
	currentIsResult = asResult;
	currentExpired = false;
	slot.lastShownIndex = ++displayCount;
	clearTimeout(slotTimeout);
	const duration = asResult ? parameters.value.resultDuration_s * 1000 : 10_000;
	slotTimeout = window.setTimeout(onSlotComplete, duration);
}

/**
 * Updates the position of the displayed poll among the ones cycled through.
 * Not called during transitions so it doesn't change while hiding.
 */
function updateCounter(): void {
	const cycled = parameters.value.showOnlyResult ? pollSlots.filter((s) => s.ended) : pollSlots;
	const index = currentPollSlot ? cycled.indexOf(currentPollSlot) : -1;
	currentPollIndex.value = cycled.length > 1 && index > -1 ? `${index + 1}/${cycled.length}` : "";
}

function onSlotComplete(): void {
	currentExpired = true;
	// Result displayed long enough, forget that poll
	if (currentIsResult && currentPollSlot?.ended)
		pollSlots = pollSlots.filter((s) => s !== currentPollSlot);
	void refresh();
}

/**
 * Updates what's on screen from the known polls
 */
async function refresh(): Promise<void> {
	if (!parametersReceived) return;
	if (transitioning) {
		refreshPending = true;
		return;
	}

	const target = pickNextPoll();
	if (currentPollSlot && target?.slot === currentPollSlot) {
		if (target.asResult === currentIsResult) {
			// Same poll stays on screen, update its data
			poll.value = currentPollSlot.poll;
			if (currentExpired) startSlot(currentPollSlot, currentIsResult);
			updateCounter();
			return;
		}
		if (target.asResult && show.value) {
			// Displayed poll ended, show its result in place
			poll.value = currentPollSlot.poll;
			startSlot(currentPollSlot, true);
			showWinner.value = true;
			updateCounter();
			return;
		}
	}

	transitioning = true;
	clearTimeout(slotTimeout);
	let next = target;
	if (show.value && next) {
		// Another poll replaces the displayed one, only swap the window's content
		contentVisible.value = false;
		await Utils.promisedTimeout(300);
		// Polls may have changed during the animation
		next = pickNextPoll();
	}
	if (show.value && !next) {
		// Nothing left to display
		show.value = false;
		await Utils.promisedTimeout(1000);
		next = pickNextPoll();
	}
	// Reset once hidden so the result keeps its winner highlight while hiding
	showWinner.value = false;

	currentPollSlot = next?.slot ?? null;
	poll.value = currentPollSlot?.poll ?? null;
	updateCounter();
	if (next) {
		// Show icon only if there's more than 1 active poll
		showPlatform.value = pollSlots.length > 1;
		startSlot(next.slot, next.asResult);
		// wait a frame so renderer sees "showWinner"'s switch from false to true
		await nextTick();
		showWinner.value = next.asResult;
		show.value = true;
	}
	// make window resize to new content
	contentVisible.value = true;
	transitioning = false;

	if (refreshPending) {
		refreshPending = false;
		void refresh();
	}
}
</script>
