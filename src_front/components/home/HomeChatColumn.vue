<template>
	<div class="homechatcolumn">
		<div class="list" ref="listEl" @scroll="onScroll">
			<div
				v-for="m in list"
				:key="m.id"
				class="messageHolder"
				:class="{ lastSpoiler: m.id == lastSpoilerId }"
			>
				<HomeChatMessage
					:message="m"
					@click="onMessageClick($event, m.id)"
					@shoutout="emit('shoutout', $event)"
				/>
				<div v-if="m.id == readMarkId" class="readMark"></div>
			</div>
		</div>

		<Transition name="paused">
			<button v-if="paused" type="button" class="pausedBt" @click="scrollToBottom()">
				<span>{{ t("chat.paused") }}</span>
				<span v-if="pendingCount > 0"> (+{{ pendingCount }})</span>
			</button>
		</Transition>
	</div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import HomeChatMessage from "./HomeChatMessage.vue";
import type { Entry, RaidEntry } from "./HomeChatPreview.vue";

const props = defineProps<{
	messages: Entry[];
	filter?: (entry: Entry) => boolean;
}>();

const emit = defineEmits<{
	layout: [];
	shoutout: [raid: RaidEntry];
}>();

const { t } = useI18n();

const listEl = useTemplateRef("listEl");

const readMarkId = ref(-1);
const pendingCount = ref(0);
const paused = ref(false);

let resizeObserver: ResizeObserver | undefined;

const list = computed(() => (props.filter ? props.messages.filter(props.filter) : props.messages));

const lastSpoilerId = computed(() => list.value.findLast((m) => m.kind == "chat" && m.spoiler)?.id);

function isAtBottom(): boolean {
	const el = listEl.value;
	if (!el) return true;
	return el.scrollHeight - el.scrollTop - el.clientHeight < 30;
}

function scrollToBottom(): void {
	const el = listEl.value;
	if (!el) return;
	el.scrollTop = el.scrollHeight;
	pendingCount.value = 0;
	paused.value = false;
}

function onScroll(): void {
	paused.value = !isAtBottom();
	if (!paused.value) pendingCount.value = 0;
	emit("layout");
}

function onMessageClick(e: MouseEvent, id: number): void {
	if ((e.target as HTMLElement).closest("button")) return;
	toggleReadMark(id);
}

function toggleReadMark(id: number): void {
	//Do not move the mark when selecting text
	if (window.getSelection()?.type === "Range") return;
	readMarkId.value = readMarkId.value == id ? -1 : id;
	emit("layout");
}

/**
 * Like the real chat, auto scroll pauses when the list was scrolled up.
 * Runs before the list renders the new entries, so the scroll position is still the old one.
 */
watch(
	() => props.messages.at(-1)?.id,
	async (_id, prevId) => {
		const start = props.messages.findIndex((m) => m.id == prevId) + 1;
		const added = props.messages.slice(start).filter((m) => !props.filter || props.filter(m));
		if (added.length == 0) return;
		const wasAtBottom = isAtBottom();
		await nextTick();
		if (wasAtBottom) scrollToBottom();
		else {
			paused.value = true;
			pendingCount.value += added.length;
		}
	},
);

watch(
	() => props.filter,
	async () => {
		await nextTick();
		if (!paused.value) scrollToBottom();
	},
);

onMounted(() => {
	scrollToBottom();
	resizeObserver = new ResizeObserver(() => {
		if (!paused.value) scrollToBottom();
		emit("layout");
	});
	resizeObserver.observe(listEl.value!);
});

onBeforeUnmount(() => {
	resizeObserver?.disconnect();
});

defineExpose({ listEl, toggleReadMark });
</script>

<style scoped lang="less">
.homechatcolumn {
	display: flex;
	flex-direction: column;
	min-height: 0;
	background-color: var(--background-color-primary);

	.list {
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
		border: none;
		background-color: var(--color-primary);
		color: #ffffff;
		font: inherit;
		font-size: 0.8em;
		text-align: center;
		white-space: nowrap;
		cursor: pointer;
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
}

@media (prefers-reduced-motion: reduce) {
	.homechatcolumn .pausedBt.paused-enter-active,
	.homechatcolumn .pausedBt.paused-leave-active {
		transition: none;
	}
}
</style>
