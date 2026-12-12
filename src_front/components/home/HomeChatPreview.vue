<template>
	<div
		class="homechatpreview"
		:class="{ twoColumns }"
		ref="rootEl"
		role="group"
		:aria-label="t('home.preview.label')"
	>
		<div class="columnsToggle" role="group" :aria-label="t('home.preview.columns_label')">
			<button
				v-for="count in [1, 2]"
				:key="count"
				type="button"
				class="columnsBt"
				:aria-pressed="twoColumns == (count == 2)"
				@click="twoColumns = count == 2"
			>
				<span class="columnsIcon" aria-hidden="true"
					><span v-for="i in count" :key="i"></span
				></span>
				<span>{{ t("home.preview.columns", { COUNT: count }, count) }}</span>
			</button>
		</div>

		<div class="chat">
			<div
				class="greetPanel"
				ref="greetPanelEl"
				v-show="greetList.length > 0"
				:class="{ resized: greetHeight > -1 }"
				:style="greetHeight > -1 ? { height: greetHeight + 'px' } : undefined"
			>
				<div class="greetHeader" ref="greetHeaderEl">
					<div class="greetTitleRow" ref="greetTitleEl">
						<button
							type="button"
							class="headerBt"
							aria-disabled="true"
							:aria-label="t('greet.auto_scroll_off_aria')"
							v-tooltip="t('greet.auto_scroll_down')"
						>
							<Icon name="scrollDown" />
						</button>
						<span class="greetTitle"
							>{{ t("greet.title") }}
							<span class="count">({{ greetList.length }})</span></span
						>
						<button
							type="button"
							class="headerBt"
							:aria-label="t('greet.clearBt')"
							v-tooltip="t('greet.clearBt')"
							@click="clearGreet()"
						>
							<Icon name="checkmark" />
						</button>
						<button
							type="button"
							class="headerBt"
							aria-disabled="true"
							:aria-label="t('greet.resetBt')"
							v-tooltip="t('greet.resetBt')"
						>
							<Icon name="date_clear" />
						</button>
					</div>
					<div class="greetAutoDelete" aria-hidden="true">
						<Icon name="timeout" />
						<span>{{ t("greet.auto_delete") }}</span>
						<span class="autoDeleteValue" :style="{ cursor: 'not-allowed' }"
							>30m ▾</span
						>
					</div>
				</div>
				<div class="greetList" ref="greetListEl" @mouseleave="greetOverIndex = -1">
					<button
						v-for="(m, index) in greetList"
						:key="m.id"
						type="button"
						class="greetItem"
						:class="{ odd: index % 2 == 0, fading: index <= greetOverIndex }"
						@mouseenter="greetOverIndex = index"
						@click="readGreet(index)"
					>
						<HomeChatMessage :message="m" lightMode />
					</button>
				</div>
				<div
					class="grip"
					aria-hidden="true"
					@pointerdown.prevent="startGreetResize"
					@pointermove="onGreetResize"
				></div>
			</div>

			<HomeChatColumn
				ref="mainColumn"
				class="column mainColumn"
				:messages="messages"
				:filter="twoColumns ? isChat : undefined"
				@layout="scheduleStickers()"
			/>

			<HomeChatColumn
				v-if="twoColumns"
				class="column activityColumn"
				:messages="messages"
				:filter="(entry) => !isChat(entry)"
			/>

			<form
				class="chatForm"
				:class="{ emergency: emergencyEnabled }"
				@submit.prevent="sendMessage()"
			>
				<button
					v-for="bt in leftFormButtons"
					:key="bt.icon"
					type="button"
					class="formBt"
					aria-disabled="true"
					:aria-label="t(bt.label)"
					v-tooltip="t(bt.label)"
				>
					<Icon :name="bt.icon" />
				</button>
				<input
					ref="inputEl"
					class="formInput"
					type="text"
					v-model="draft"
					maxlength="200"
					:placeholder="inputPlaceholder"
					:aria-label="inputPlaceholder"
				/>
				<button
					type="button"
					class="formBt"
					aria-disabled="true"
					:aria-label="t('chat.form.emoteBt_aria')"
					v-tooltip="t('chat.form.emoteBt_aria')"
				>
					<Icon name="emote" />
				</button>
				<button
					type="button"
					class="formBt emergencyBt"
					ref="emergencyBtEl"
					:aria-label="emergencyLabel"
					v-tooltip="emergencyLabel"
					@click="toggleEmergency()"
				>
					<Icon name="emergency" />
				</button>
			</form>
		</div>

		<div
			v-for="s in stickers"
			:key="s.id"
			class="sticker"
			:class="[s.id, { visible: s.visible, animated: animateStickers }]"
			:style="{ '--y': s.y + 'px' }"
			aria-hidden="true"
		>
			{{ t(s.label) }}
			<span v-if="s.id == 'readMark'" class="details">{{
				t("home.preview.sticker_readmark_info")
			}}</span>
		</div>
	</div>
</template>

<script setup lang="ts">
import Utils from "@/utils/Utils";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import HomeChatColumn from "./HomeChatColumn.vue";
import HomeChatMessage from "./HomeChatMessage.vue";

export interface PreviewUser {
	name: string;
	color: string;
	mod?: boolean;
	broadcaster?: boolean;
	createdAt?: number;
}

export interface ChatEntry {
	id: number;
	kind: "chat";
	user: PreviewUser;
	textKey?: string;
	text?: string;
	firstTime?: boolean;
	firstToday?: boolean;
	spoiler?: boolean;
}

export interface SubEntry {
	id: number;
	kind: "sub";
	user: PreviewUser;
	tier: number;
	months: number;
}

export interface EmergencyEntry {
	id: number;
	kind: "emergency";
	enabled: boolean;
}

export interface FollowOnlyEntry {
	id: number;
	kind: "followOnly";
	enabled: boolean;
}

export interface FollowEntry {
	id: number;
	kind: "follow";
	user: PreviewUser;
}

export interface PreviewStream {
	title: string;
	category: string;
	duration: number;
}

export interface RaidEntry {
	id: number;
	kind: "raid";
	user: PreviewUser;
	viewers: number;
	stream: PreviewStream;
}

export interface PollEntry {
	id: number;
	kind: "poll";
	title: string;
	choices: {
		label: string;
		votes: number;
	}[];
}

export interface PredictionEntry {
	id: number;
	kind: "prediction";
	title: string;
	outcomes: {
		label: string;
		votes: number;
		voters: number;
	}[];
	winnerIndex: number;
}

export type Entry =
	| ChatEntry
	| SubEntry
	| FollowEntry
	| RaidEntry
	| EmergencyEntry
	| FollowOnlyEntry
	| PollEntry
	| PredictionEntry;

type StickerId = "greet" | "readMark" | "spoiler" | "emergency";

interface Sticker {
	id: StickerId;
	label: string;
	y: number;
	visible: boolean;
}

const MAX_MESSAGES = 200;
const MAX_GREET = 20;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const { t, tm, locale } = useI18n();

const twoColumns = defineModel<boolean>("twoColumns", { default: false });

const rootEl = useTemplateRef("rootEl");
const mainColumn = useTemplateRef("mainColumn");
const greetListEl = useTemplateRef("greetListEl");
const greetPanelEl = useTemplateRef("greetPanelEl");
const greetHeaderEl = useTemplateRef("greetHeaderEl");
const greetTitleEl = useTemplateRef("greetTitleEl");
const emergencyBtEl = useTemplateRef("emergencyBtEl");
const inputEl = useTemplateRef("inputEl");

const leftFormButtons = [
	{ icon: "params", label: "chat.form.paramsBt_aria" },
	{ icon: "commands", label: "chat.form.cmdsBt_aria" },
];

const STREAMER: PreviewUser = { name: "me", color: "#26c6da", broadcaster: true };
const REGULARS: PreviewUser[] = [
	{ name: "Durss", color: "#9acd32", mod: true },
	{ name: "Shakawah", color: "#00c4ff", createdAt: Date.now() - 15 * DAY * Math.random() },
	{ name: "xurei", color: "#ee8202" },
	{ name: "MarinoPesto", color: "#5f9ea0" },
	{ name: "geekatori", color: "#e6b944", createdAt: Date.now() - 25 * MINUTE },
	{ name: "Arteficier", color: "#00ff7f" },
];

const RAIDER: PreviewUser = { name: "Guile", color: "#ffa700" };

const RAID_CHANNELS: PreviewUser[] = [
	{ name: "Shakawah", color: "#00c4ff" },
	{ name: "xurei", color: "#ee8202" },
	{ name: "MarinoPesto", color: "#5f9ea0" },
	{ name: "Arteficier", color: "#00ff7f" },
];
const NEWCOMERS: PreviewUser[] = [
	{ name: "Loxetv", color: "#ff0000" },
	{ name: "velvetshadow", color: "#ff2c95" },
	{ name: "recalbox", color: "#f5a623" },
	{ name: "flipperflaps", color: "#daa520" },
	{ name: "hezoq", color: "#9c57b3" },
	{ name: "asiamusic", color: "#8a2be2" },
	{ name: "lcdstef", color: "#8a2be2" },
	{ name: "numendil__", color: "#8a2be2" },
	{ name: "zachbussey", color: "#94ff8b" },
	{ name: "drilmo_et_pandah", color: "#4dd0e1" },
	{ name: "fairuven", color: "#1e90ff" },
];
// Picked by name so reordering the list doesn't swap them
const xurei = REGULARS.find((u) => u.name == "xurei")!;
const arteficier = REGULARS.find((u) => u.name == "Arteficier")!;

let nextId = 1;
const raidMessage: ChatEntry = {
	id: nextId++,
	kind: "chat",
	user: RAIDER,
	textKey: "home.preview.msg_raid",
	firstTime: true,
};
const helloMessage: ChatEntry = {
	id: nextId++,
	kind: "chat",
	user: xurei,
	textKey: "home.preview.msg_overlays",
	firstToday: true,
};
const resub: SubEntry = { id: nextId++, kind: "sub", user: arteficier, tier: 1, months: 6 };

const messages = ref<Entry[]>([]);
const greetList = ref<ChatEntry[]>([]);

const greetOverIndex = ref(-1);
const greetHeight = ref(-1);
const emergencyEnabled = ref(false);
const draft = ref("");
const stickers = ref<Sticker[]>([
	{ id: "greet", label: "home.preview.sticker_greet", y: 0, visible: false },
	{ id: "readMark", label: "home.preview.sticker_readmark", y: 0, visible: false },
	{ id: "spoiler", label: "home.preview.sticker_spoiler", y: 0, visible: false },
	{ id: "emergency", label: "home.preview.sticker_emergency", y: 0, visible: false },
]);
const animateStickers = ref(false);

const usedNewcomers = new Set<string>();
const timeouts = new Set<number>();
let randomMessageTimeout = -1;
let resizeStartY = 0;
let resizeStartHeight = 0;
let stickersFrame = -1;
let resizeObserver: ResizeObserver | undefined;

const isChat = (entry: Entry): boolean => entry.kind == "chat";

const inputPlaceholder = computed(() =>
	t("chat.form.input_placeholder", { CHANNEL: "my channel" }),
);

const emergencyLabel = computed(() =>
	t(
		emergencyEnabled.value
			? "chat.form.emergency_stopBt_aria"
			: "chat.form.emergency_startBt_aria",
	),
);

function scheduleStickers(): void {
	if (stickersFrame > -1) return;
	stickersFrame = requestAnimationFrame(updateStickers);
}

/**
 * Moves each sticker next to the element it points at.
 * Read mark and spoiler follow the chat scroll and fade out once scrolled out of view.
 */
function updateStickers(): void {
	stickersFrame = -1;
	const root = rootEl.value;
	const list = mainColumn.value?.listEl;
	if (!root || !list) return;
	// Screen positions so the chat's 3D tilt is taken into account
	const rootTop = root.getBoundingClientRect().top;
	const listRect = list.getBoundingClientRect();
	const middleOf = (el: Element | null | undefined): number | null => {
		if (!el) return null;
		const rect = el.getBoundingClientRect();
		return (rect.top + rect.bottom) / 2;
	};
	const inList = (y: number | null): number | null =>
		y != null && y >= listRect.top && y <= listRect.bottom ? y : null;

	const anchors: Record<StickerId, number | null> = {
		greet: greetList.value.length > 0 ? middleOf(greetTitleEl.value) : null,
		// The mark is the bottom border of a very tall overlay
		readMark: inList(list.querySelector(".readMark")?.getBoundingClientRect().bottom ?? null),
		spoiler: inList(middleOf(list.querySelector(".lastSpoiler"))),
		emergency: middleOf(emergencyBtEl.value),
	};

	for (const sticker of stickers.value) {
		const y = anchors[sticker.id];
		// Hidden stickers stay where they were while fading out
		sticker.visible = y != null;
		if (y != null) sticker.y = Math.round(y - rootTop);
	}

	// A spoiler at the bottom of the chat would put its sticker over the emergency one
	const spoiler = stickers.value.find((s) => s.id == "spoiler")!;
	const emergency = stickers.value.find((s) => s.id == "emergency")!;
	spoiler.y = Math.min(spoiler.y, emergency.y);

	if (!animateStickers.value) requestAnimationFrame(() => (animateStickers.value = true));
}

/**
 * Adds a message to the chat
 */
function pushMessage(entry: Entry): void {
	messages.value.push(entry);
	const overflow = messages.value.length - MAX_MESSAGES;
	if (overflow > 0) messages.value.splice(0, overflow);
}

async function pushGreet(entry: ChatEntry): Promise<void> {
	greetList.value.push(entry);
	if (greetList.value.length > MAX_GREET) greetList.value.shift();
	await nextTick();
	const el = greetListEl.value;
	if (el) el.scrollTop = el.scrollHeight;
}

/**
 * remove "greet them" message at given index
 */
function readGreet(index: number): void {
	const hadFocus = greetPanelEl.value?.contains(document.activeElement);
	greetList.value.splice(0, index + 1);
	greetOverIndex.value = -1;
	if (hadFocus) void keepGreetFocus();
}

/**
 * Clears Greet Them panel
 */
function clearGreet(): void {
	const hadFocus = greetPanelEl.value?.contains(document.activeElement);
	greetList.value = [];
	greetOverIndex.value = -1;
	if (hadFocus) void keepGreetFocus();
}

/**
 * The focused message is gone: focus the next one, or the input if the panel is now hidden
 */
async function keepGreetFocus(): Promise<void> {
	await nextTick();
	const next = greetListEl.value?.querySelector<HTMLElement>(".greetItem");
	(next ?? inputEl.value)?.focus();
}

/**
 * Starts resizing the greet panel from its bottom grip, like the real one
 */
function startGreetResize(e: PointerEvent): void {
	const panel = greetPanelEl.value;
	if (!panel) return;
	(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	resizeStartY = e.clientY;
	resizeStartHeight = panel.offsetHeight;
}

function onGreetResize(e: PointerEvent): void {
	const panel = greetPanelEl.value;
	if (!panel || !(e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) return;
	// At least the header and one message, at most 80% of the chat (same limit as the real one)
	const min = (greetHeaderEl.value?.offsetHeight ?? 0) + 32;
	const max = (panel.parentElement?.clientHeight ?? 400) * 0.8;
	const height = resizeStartHeight + e.clientY - resizeStartY;
	greetHeight.value = Math.round(Math.max(min, Math.min(max, height)));
}

function toggleEmergency(): void {
	const enabled = !emergencyEnabled.value;
	emergencyEnabled.value = enabled;
	pushMessage({ id: nextId++, kind: "emergency", enabled });
	pushMessage({ id: nextId++, kind: "followOnly", enabled });
}

function sendMessage(): void {
	let text = draft.value.trim();
	let spoiler = false;
	if (text.startsWith("||")) {
		spoiler = true;
		text = text.replace(/^\|\|\s*/, "").replace(/\s*\|\|$/, "");
	}
	if (!text) return;
	pushMessage({ id: nextId++, kind: "chat", user: STREAMER, text, spoiler });
	draft.value = "";
}

/**
 * Picks a random text for given i18n key
 */
function pickRandomText(key: string): string {
	return Utils.pickRand(tm(key) as string[]) ?? "";
}

function createPoll(): PollEntry {
	const poll = Utils.pickRand(
		tm("home.preview.random.polls") as { title: string; choices: string[] }[],
	)!;
	return {
		id: nextId++,
		kind: "poll",
		title: poll.title,
		choices: poll.choices.map((label) => ({ label, votes: Math.round(Math.random() * 60) })),
	};
}

function createPrediction(): PredictionEntry {
	const prediction = Utils.pickRand(
		tm("home.preview.random.predictions") as { title: string; outcomes: string[] }[],
	)!;
	const outcomes = prediction.outcomes.map((label) => {
		const voters = Math.round(2 + Math.random() * 40);
		return {
			label,
			voters,
			votes: Math.round((voters * (50 + Math.random() * 1950)) / 10) * 10,
		};
	});
	return {
		id: nextId++,
		kind: "prediction",
		title: prediction.title,
		outcomes,
		winnerIndex: Math.floor(Math.random() * outcomes.length),
	};
}

function createRaid(): RaidEntry {
	const stream = Utils.pickRand(
		tm("home.preview.random.raids") as { title: string; category: string }[],
	)!;
	return {
		id: nextId++,
		kind: "raid",
		user: Utils.pickRand(RAID_CHANNELS)!,
		viewers: Math.round(5 + Math.random() * 115),
		stream: {
			title: stream.title,
			category: stream.category,
			duration: Math.round((1 + Math.random() * 4) * 60 * MINUTE),
		},
	};
}

function pickNewUser(): PreviewUser {
	const createdAt =
		Math.random() < 0.2 ? Date.now() - Math.round(Math.random() * 14 * DAY) : undefined;
	const available = NEWCOMERS.filter((u) => !usedNewcomers.has(u.name));
	if (available.length > 0) {
		const user = Utils.pickRand(available)!;
		usedNewcomers.add(user.name);
		return { ...user, createdAt: createdAt };
	}
	//Everyone already came, make up a new name
	const user = Utils.pickRand(NEWCOMERS)!;
	return { ...user, name: user.name + Math.round(Math.random() * 98 + 1), createdAt: createdAt };
}

/**
 * Adds a message to the chat and the greet panel
 */
function pushFirstMessage(entry: ChatEntry): void {
	pushMessage(entry);
	void pushGreet(entry);
}

function addRandomMessage(roll = Math.random()): void {
	if (roll < 0.2) {
		pushFirstMessage({
			id: nextId++,
			kind: "chat",
			user: pickNewUser(),
			text: pickRandomText("home.preview.random.first_today"),
			firstToday: true,
		});
	} else if (roll < 0.3) {
		pushMessage({
			id: nextId++,
			kind: "chat",
			user: Utils.pickRand(REGULARS)!,
			text: pickRandomText("home.preview.random.spoilers"),
			spoiler: true,
		});
	} else if (roll < 0.38) {
		pushMessage({
			id: nextId++,
			kind: "sub",
			user: Utils.pickRand(REGULARS)!,
			tier: Utils.pickRand([1, 1, 1, 2, 3])!,
			months: Math.round(2 + Math.random() * 40),
		});
	} else if (roll < 0.42) {
		pushMessage(createPoll());
	} else if (roll < 0.46) {
		pushMessage(createPrediction());
	} else if (roll < 0.54) {
		pushMessage({ id: nextId++, kind: "follow", user: pickNewUser() });
	} else {
		pushMessage({
			id: nextId++,
			kind: "chat",
			user: Utils.pickRand(REGULARS)!,
			text: pickRandomText("home.preview.random.messages"),
		});
	}
}

/**
 * No new message while the user reads or types in the preview, or with reduced motion
 */
function holdMessages(): boolean {
	const root = rootEl.value;
	return (
		window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
		root?.matches(":hover") === true ||
		root?.contains(document.activeElement) === true
	);
}

function scheduleRandomMessage(): void {
	const delay = 2000 + Math.random() * 5000;
	randomMessageTimeout = window.setTimeout(() => {
		if (!document.hidden && !holdMessages()) {
			if (Math.random() < 0.03) pushMessage(createRaid());
			else addRandomMessage();
		}
		scheduleRandomMessage();
	}, delay);
}

watch([() => messages.value.at(-1)?.id, () => greetList.value.length, locale, twoColumns], () =>
	scheduleStickers(),
);

onMounted(() => {
	scheduleRandomMessage();
	let total = 22;
	for (let i = 0; i < total; i++) {
		if (i === total - 6) pushFirstMessage(helloMessage);
		if (i === total - 5) {
			pushMessage({
				id: nextId++,
				kind: "chat",
				user: Utils.pickRand(REGULARS)!,
				text: pickRandomText("home.preview.random.spoilers"),
				spoiler: true,
			});
		} else if (i === total - 4)
			pushMessage(Math.random() < 0.5 ? createPoll() : createPrediction());
		else if (i === total - 3)
			pushMessage({ id: nextId++, kind: "follow", user: pickNewUser() });
		else if (i === total - 2) pushMessage(resub);
		else if (i === total - 1) {
			pushMessage(createRaid());
			pushFirstMessage(raidMessage);
		} else addRandomMessage(i === 8 ? 0.25 : Math.random());
		if (i == total - 8) {
			mainColumn.value?.toggleReadMark(messages.value.findLast(isChat)!.id);
		}
	}

	resizeObserver = new ResizeObserver(() => scheduleStickers());
	resizeObserver.observe(rootEl.value!);
	// Messages change height once the font is loaded
	void document.fonts.ready.then(() => scheduleStickers());
});

onBeforeUnmount(() => {
	clearTimeout(randomMessageTimeout);
	timeouts.forEach((timeout) => clearTimeout(timeout));
	cancelAnimationFrame(stickersFrame);
	resizeObserver?.disconnect();
});
</script>

<style scoped lang="less">
.homechatpreview {
	position: relative;

	.columnsToggle {
		display: flex;
		gap: 0.25em;
		width: fit-content;
		margin: 0 auto 1em;
		padding: 0.25em;
		border-radius: 0.75em;
		background-color: var(--background-color-secondary);
		font-size: 0.9rem;

		.columnsBt {
			display: flex;
			align-items: center;
			gap: 0.5em;
			padding: 0.35em 0.75em;
			border-radius: 0.5em;
			color: var(--color-text);
			transition:
				background-color 0.2s,
				color 0.2s;
			&:hover {
				background-color: var(--background-color-fader);
			}
			&[aria-pressed="true"] {
				background-color: var(--color-primary);
				color: var(--color-light);
				cursor: default;
			}
		}

		.columnsIcon {
			display: flex;
			gap: 0.15em;
			width: 1.25em;
			height: 1em;
			& > span {
				flex: 1;
				border: 0.15em solid currentColor;
				border-radius: 0.2em;
			}
		}
	}

	.chat {
		// Grid areas so the greet panel can move to the second column without being duplicated
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto minmax(0, 1fr) auto;
		grid-template-areas: "greet" "main" "form";
		height: 34.5em;
		overflow: hidden;
		border: 0.2em solid var(--splitter-color);
		border-radius: 1em;
		background-color: var(--background-color-primary);
		color: var(--color-chat-message);
		text-align: left;
		font-size: 0.9rem;
		line-height: 1.25em;
		box-shadow: 0 2em 4em rgba(0, 0, 0, 0.5);
	}

	&.twoColumns {
		.chat {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			grid-template-areas: "main greet" "main activity" "form form";
			// The gap between the columns shows this color, like the real column splitter
			column-gap: 0.2em;
			background-color: var(--splitter-color);
		}
		// The greet panel has its column for itself, show more of it
		.greetPanel:not(.resized) .greetList {
			max-height: 10em;
		}
		.sticker {
			&.greet {
				--angle: 4deg;
				left: 100%;
				right: auto;
				&::after {
					left: -0.5em;
					right: auto;
				}
			}
			&.spoiler {
				left: 20%;
			}
		}
	}

	.sticker {
		position: absolute;
		top: 0;
		z-index: 1;
		padding: 0.5em 0.9em;
		border-radius: 0.75em;
		color: #ffffff;
		font-size: 1.125rem;
		font-weight: 800;
		letter-spacing: -0.025em;
		white-space: nowrap;
		box-shadow: 0.2em 0.25em 0 rgba(0, 0, 0, 0.75);
		pointer-events: none;
		opacity: 0;
		visibility: hidden;
		display: flex;
		flex-direction: column;
		transform: translateY(calc(var(--y) - 50%)) rotate(var(--angle));
		&.visible {
			opacity: 1;
			visibility: visible;
		}
		&.animated {
			transition:
				opacity 0.2s,
				visibility 0.2s;
		}
		--bg: transparent;
		background-color: var(--bg);
		&.greet,
		&.readMark {
			right: calc(100%);
		}
		&.spoiler,
		&.emergency {
			left: calc(100%);
			&::after {
				left: -0.5em;
				right: auto;
			}
		}
		&.greet {
			--angle: -4deg;
			--bg: var(--color-primary);
			top: 1em;
		}
		&.readMark {
			--angle: 0;
			--bg: var(--color-secondary);
		}
		&.spoiler {
			--angle: -3deg;
			--bg: var(--color-text);
			left: calc(35%);
			margin-top: -2.5em;
			color: var(--color-text-inverse);
			&::after {
				left: 50%;
				top: auto;
				right: auto;
				bottom: -0.5em;
				transform: translate(-50%, 0) rotate(45deg);
			}
		}
		&.emergency {
			--angle: 3deg;
			--bg: var(--color-alert);
		}
		&::after {
			content: "";
			position: absolute;
			top: 50%;
			right: -0.5em;
			width: 1em;
			height: 1em;
			background-color: var(--bg);
			transform: translateY(-50%) rotate(45deg);
		}
		& > .details {
			font-size: 0.8rem;
			font-weight: 400;
			margin-top: -0.25em;
			font-style: italic;
			opacity: 0.8;
		}
	}

	button {
		font: inherit;
		color: inherit;
		border: none;
		background: none;
		padding: 0;
		cursor: pointer;
	}

	.greetPanel {
		grid-area: greet;
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		flex-shrink: 0;
		background-color: var(--background-color-secondary);

		&.resized .greetList {
			flex: 1;
			min-height: 0;
			max-height: none;
		}

		.grip {
			position: absolute;
			bottom: -0.5em;
			left: 0;
			width: 100%;
			height: 0.75em;
			cursor: ns-resize;
			touch-action: none;
			user-select: none;
		}
		.greetHeader {
			padding: 0.5em 0;
			background-color: var(--color-primary);
			color: var(--color-light);
			.icon {
				height: 1.2em;
				margin: 0.25em;
			}
			.greetTitleRow {
				display: flex;
				align-items: center;
				justify-content: center;
				.headerBt {
					display: flex;
					border-radius: 0.5em;
					&:hover {
						background-color: rgba(255, 255, 255, 0.2);
					}
					&[aria-disabled="true"] {
						cursor: not-allowed;
						&:hover {
							background-color: transparent;
						}
					}
				}
			}

			.greetTitle {
				margin: 0 0.5em;
				font-size: 1.5rem;
				font-weight: 700;
				line-height: 1.2;
				.count {
					font-size: 0.65em;
					font-weight: 400;
				}
			}

			.greetAutoDelete {
				display: flex;
				align-items: center;
				justify-content: center;
				gap: 0.5em;
				margin-top: 0.2em;
				font-size: 0.8rem;
				.icon {
					height: 0.9em;
					margin: 0;
				}
				.autoDeleteValue {
					padding: 0 0.25em;
					border-radius: 0.25em;
					background-color: rgba(0, 0, 0, 0.5);
					font-size: 0.6875rem;
				}
			}
		}

		.greetList {
			max-height: 5em;
			overflow-y: auto;
			border: 2px solid var(--color-primary);
			border-top: none;
			border-bottom-left-radius: var(--border-radius);
			border-bottom-right-radius: var(--border-radius);
			box-shadow: 0 2px 2px #00000080;
		}

		.greetItem {
			display: block;
			width: 100%;
			border-radius: 0.5em;
			text-align: left;
			line-height: inherit;
			&.odd {
				background-color: var(--background-color-fadest);
			}
			&.fading {
				opacity: 0.3;
			}
		}
	}

	.mainColumn {
		grid-area: main;
	}

	.activityColumn {
		grid-area: activity;
	}

	.chatForm {
		grid-area: form;
		display: flex;
		align-items: center;
		gap: 0.1em;
		padding: 0.25em;
		background-color: var(--background-color-secondary);
		box-shadow: 0 -0.1em 0.1em rgba(0, 0, 0, 0.5);
		color: var(--color-text);
		transition: background-color 0.25s;

		.formBt {
			display: flex;
			align-items: center;
			justify-content: center;
			flex-shrink: 0;
			width: 2em;
			height: 2em;
			.icon {
				height: 1.2em;
			}
			&[aria-disabled="true"] {
				cursor: not-allowed;
			}
		}

		.emergencyBt {
			margin-left: 0.5em;
			border-radius: 0.5em;
			background-color: var(--color-alert);
			color: #ffffff;
			transition:
				background-color 0.25s,
				color 0.25s;
			&:hover {
				background-color: var(--color-alert-light);
			}
		}

		.formInput {
			flex: 1;
			min-width: 0;
			height: 2em;
			margin: 0 0.25em;
			padding: 0 0.5em;
			border: none;
			border-radius: 0.5em;
			background-color: var(--background-color-fader);
			color: inherit;
			font: inherit;
			font-size: 0.875rem;
			box-shadow: none;
			&::placeholder {
				color: inherit;
				opacity: 0.5;
			}
			&:focus {
				outline: 0.2em solid var(--color-text-fade);
				outline-offset: 0;
			}
		}

		&.emergency {
			background-color: var(--color-alert);
			color: #ffffff;
			.formInput:focus {
				outline-color: rgba(255, 255, 255, 0.5);
			}
			.emergencyBt {
				background-color: #ffffff;
				color: var(--color-alert);
				&:hover {
					background-color: #eeeeee;
				}
			}
		}
	}
}

@media (prefers-reduced-motion: reduce) {
	.homechatpreview .sticker.animated {
		transition:
			opacity 0.2s,
			visibility 0.2s;
	}
}

@media only screen and (max-width: 960px) {
	.homechatpreview .sticker {
		display: none;
	}
}
</style>
