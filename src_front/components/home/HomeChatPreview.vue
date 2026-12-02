<template>
	<div class="homechatpreview" ref="rootEl" role="group" :aria-label="t('home.preview.label')">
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

			<div class="chatList" ref="chatListEl" @scroll="onScroll">
				<div
					v-for="m in messages"
					:key="m.id"
					class="messageHolder"
					:class="{ lastSpoiler: m.id == lastSpoilerId }"
				>
					<HomeChatMessage :message="m" @click="toggleReadMark(m.id)" />
					<div v-if="m.id == readMarkId" class="readMark"></div>
				</div>
			</div>

			<Transition name="paused">
				<button v-if="paused" type="button" class="pausedBt" @click="scrollToBottom()">
					<span>{{ t("chat.paused") }}</span>
					<span v-if="pendingCount > 0"> (+{{ pendingCount }})</span>
				</button>
			</Transition>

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
					:aria-pressed="emergencyEnabled"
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

export type Entry = ChatEntry | SubEntry | EmergencyEntry | FollowOnlyEntry;

type StickerId = "greet" | "readMark" | "spoiler" | "emergency";

interface Sticker {
	id: StickerId;
	label: string;
	y: number;
	visible: boolean;
}

const MAX_MESSAGES = 60;
const MAX_GREET = 20;
const BOTTOM_THRESHOLD = 30;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const { t, tm, locale } = useI18n();

const rootEl = useTemplateRef("rootEl");
const chatListEl = useTemplateRef("chatListEl");
const greetListEl = useTemplateRef("greetListEl");
const greetPanelEl = useTemplateRef("greetPanelEl");
const greetHeaderEl = useTemplateRef("greetHeaderEl");
const greetTitleEl = useTemplateRef("greetTitleEl");
const emergencyBtEl = useTemplateRef("emergencyBtEl");

const leftFormButtons = [
	{ icon: "params", label: "chat.form.paramsBt_aria" },
	{ icon: "commands", label: "chat.form.cmdsBt_aria" },
];

const STREAMER: PreviewUser = { name: "me", color: "#26c6da", broadcaster: true };
const REGULARS: PreviewUser[] = [
	{ name: "Durss", color: "#ff69b4", mod: true },
	{ name: "Shakawah", color: "#daa520", createdAt: Date.now() - 15 * DAY * Math.random() },
	{ name: "xurei", color: "#9acd32" },
	{ name: "MarinoPesto", color: "#ff7f50" },
	{ name: "geekatori", color: "#b48cff", createdAt: Date.now() - 25 * MINUTE },
	{ name: "Arteficier", color: "#e04e00" },
];

const RAIDER: PreviewUser = { name: "Guile", color: "#1e90ff" };
const NEWCOMERS: PreviewUser[] = [
	{ name: "Loxetv", color: "#00c8af" },
	{ name: "velvetshadow", color: "#ff4f9a" },
	{ name: "recalbox", color: "#f5a623" },
	{ name: "flipperflaps", color: "#5fb3ff" },
	{ name: "hezoq", color: "#c792ea" },
	{ name: "asiamusic", color: "#7bd389" },
	{ name: "lcdstef", color: "#ff8a65" },
	{ name: "numendil__", color: "#a0a0ff" },
	{ name: "zachbussey", color: "#ffd54f" },
	{ name: "drilmo_et_pandah", color: "#4dd0e1" },
	{ name: "fairuven", color: "#f48fb1" },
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
const readMarkId = ref();
const pendingCount = ref(0);
const paused = ref(false);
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
let randomMessageTimeout = -1;
let resizeStartY = 0;
let resizeStartHeight = 0;
let stickersFrame = -1;
let resizeObserver: ResizeObserver | undefined;

const lastSpoilerId = computed(
	() => messages.value.findLast((m) => m.kind == "chat" && m.spoiler)?.id,
);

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

function isAtBottom(): boolean {
	const el = chatListEl.value;
	if (!el) return true;
	return el.scrollHeight - el.scrollTop - el.clientHeight < BOTTOM_THRESHOLD;
}

function scrollToBottom(): void {
	const el = chatListEl.value;
	if (!el) return;
	el.scrollTop = el.scrollHeight;
	pendingCount.value = 0;
	paused.value = false;
}

function onScroll(): void {
	paused.value = !isAtBottom();
	if (!paused.value) pendingCount.value = 0;
	scheduleStickers();
}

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
	const list = chatListEl.value;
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
 * Adds a message to the chat.
 * Like the real chat, auto scroll pauses when the list was scrolled up.
 */
async function pushMessage(entry: Entry, forceScroll = false): Promise<void> {
	const wasAtBottom = isAtBottom();
	messages.value.push(entry);
	const overflow = messages.value.length - MAX_MESSAGES;
	if (overflow > 0) {
		const removed = messages.value.splice(0, overflow);
		if (removed.some((m) => m.id == readMarkId.value)) readMarkId.value = -1;
	}
	await nextTick();
	if (wasAtBottom || forceScroll) scrollToBottom();
	else {
		paused.value = true;
		pendingCount.value++;
	}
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
	greetList.value.splice(0, index + 1);
	greetOverIndex.value = -1;
}

/**
 * Clears Greet Them panel
 */
function clearGreet(): void {
	greetList.value = [];
	greetOverIndex.value = -1;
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

async function onGreetResize(e: PointerEvent): Promise<void> {
	const panel = greetPanelEl.value;
	if (!panel || !(e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) return;
	// At least the header and one message, at most 80% of the chat (same limit as the real one)
	const min = (greetHeaderEl.value?.offsetHeight ?? 0) + 32;
	const max = (panel.parentElement?.clientHeight ?? 400) * 0.8;
	const height = resizeStartHeight + e.clientY - resizeStartY;
	// Keep the chat stuck to the bottom while it shrinks
	const stickToBottom = isAtBottom();
	greetHeight.value = Math.round(Math.max(min, Math.min(max, height)));
	await nextTick();
	if (stickToBottom) scrollToBottom();
}

function toggleReadMark(id: number): void {
	//Do not move the mark when selecting text
	if (window.getSelection()?.type === "Range") return;
	readMarkId.value = readMarkId.value == id ? -1 : id;
}

function toggleEmergency(): void {
	const enabled = !emergencyEnabled.value;
	emergencyEnabled.value = enabled;
	void pushMessage({ id: nextId++, kind: "emergency", enabled }, true);
	void pushMessage({ id: nextId++, kind: "followOnly", enabled }, true);
}

function sendMessage(): void {
	let text = draft.value.trim();
	let spoiler = false;
	if (text.startsWith("||")) {
		spoiler = true;
		text = text.replace(/^\|\|\s*/, "").replace(/\s*\|\|$/, "");
	}
	if (!text) return;
	void pushMessage({ id: nextId++, kind: "chat", user: STREAMER, text, spoiler }, true);
	draft.value = "";
}

/**
 * Picks a random text for given i18n key
 */
function pickRandomText(key: string): string {
	return Utils.pickRand(tm(key) as string[]) ?? "";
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
	void pushMessage(entry);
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
		void pushMessage({
			id: nextId++,
			kind: "chat",
			user: Utils.pickRand(REGULARS)!,
			text: pickRandomText("home.preview.random.spoilers"),
			spoiler: true,
		});
	} else if (roll < 0.38) {
		void pushMessage({
			id: nextId++,
			kind: "sub",
			user: Utils.pickRand(REGULARS)!,
			tier: Utils.pickRand([1, 1, 1, 2, 3])!,
			months: Math.round(2 + Math.random() * 40),
		});
	} else {
		void pushMessage({
			id: nextId++,
			kind: "chat",
			user: Utils.pickRand(REGULARS)!,
			text: pickRandomText("home.preview.random.messages"),
		});
	}
}

function scheduleRandomMessage(): void {
	const delay = 5000 + Math.random() * 15000;
	randomMessageTimeout = window.setTimeout(() => {
		if (!document.hidden) addRandomMessage();
		scheduleRandomMessage();
	}, delay);
}

watch([() => messages.value.at(-1)?.id, readMarkId, () => greetList.value.length, locale], () =>
	scheduleStickers(),
);

onMounted(() => {
	scrollToBottom();
	scheduleRandomMessage();
	for (let i = 0; i < 10; i++) {
		if (i === 0) pushFirstMessage(helloMessage);
		else if (i === 8) pushMessage(resub);
		else if (i === 9) pushFirstMessage(raidMessage);
		else addRandomMessage(i === 8 ? 0.25 : Math.random());
		if (i == 7) {
			toggleReadMark(messages.value![messages.value!.length - 1]!.id);
		}
	}

	resizeObserver = new ResizeObserver(() => scheduleStickers());
	resizeObserver.observe(rootEl.value!);
	resizeObserver.observe(chatListEl.value!);
	// Messages change height once the font is loaded
	void document.fonts.ready.then(() => scheduleStickers());
});

onBeforeUnmount(() => {
	clearTimeout(randomMessageTimeout);
	cancelAnimationFrame(stickersFrame);
	resizeObserver?.disconnect();
});
</script>

<style scoped lang="less">
.homechatpreview {
	position: relative;
	perspective: 87.5em;

	.chat {
		display: flex;
		flex-direction: column;
		height: 34.5em;
		overflow: hidden;
		border: 0.2em solid var(--splitter-color);
		border-radius: 1em;
		background-color: var(--background-color-primary);
		color: var(--color-chat-message);
		text-align: left;
		font-size: 0.9rem;
		line-height: 1.25em;
		transform: rotateX(5deg);
		transform-origin: center bottom;
		box-shadow: 0 2em 4em rgba(0, 0, 0, 0.5);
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

	.chatList {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		padding: 0.75em 0.5em 0.5em;
		overflow-y: auto;
		overflow-anchor: auto;
	}

	.messageHolder {
		position: relative;
		flex-shrink: 0;
		margin-top: 0.2em;

		.readMark {
			position: absolute;
			left: -0.5em;
			bottom: -0.25em;
			z-index: 1;
			width: calc(100% + 1em);
			height: 700em;
			background-color: var(--grayout);
			border-bottom: 0.2em solid var(--splitter-color);
			box-shadow: 0 0 0.25em rgba(0, 0, 0, 0.5);
			pointer-events: none;
		}
	}

	.pausedBt {
		flex-shrink: 0;
		width: 100%;
		max-height: 3em;
		overflow: hidden;
		padding: 0.5em;
		background-color: var(--color-primary);
		color: #ffffff;
		font-size: 0.8em;
		text-align: center;
		white-space: nowrap;
		transform-origin: bottom center;
		transition: background-color 0.25s;
		&:hover {
			background-color: var(--color-primary-light);
		}
		&.paused-enter-active,
		&.paused-leave-active {
			transition:
				max-height 0.2s,
				padding 0.2s,
				transform 0.2s;
		}
		&.paused-enter-from,
		&.paused-leave-to {
			max-height: 0;
			padding-top: 0;
			padding-bottom: 0;
			transform: scaleY(0);
		}
	}

	.chatForm {
		flex-shrink: 0;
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
	.homechatpreview .pausedBt.paused-enter-active,
	.homechatpreview .pausedBt.paused-leave-active {
		transition: none;
	}
}

@media only screen and (max-width: 960px) {
	.homechatpreview .sticker {
		display: none;
	}
}
</style>
