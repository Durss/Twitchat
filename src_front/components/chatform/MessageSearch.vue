<template>
	<div :class="classes" ref="rootEl">
		<div class="head">
			<div class="title">
				<Icon name="search" />
				<i18n-t scope="global" tag="h1" keypath="search.title">
					<template #COUNT
						><span class="count" v-if="messages.length > 0">
							| {{ messages.length }}</span
						></template
					>
				</i18n-t>
			</div>

			<i18n-t scope="global" class="description" tag="span" keypath="search.subtitle">
				<template #SEARCH><span class="search">{{ search }}</span></template>
			</i18n-t>

			<ClearButton @click="close()" />
		</div>

		<div class="content" ref="holder" @scroll="onScroll()">
			<Icon v-if="searching" class="loader" name="loader" />

			<div class="messages" ref="list" v-if="messages.length > 0">
				<ChatMessage
					v-for="m in displayedMessages"
					class="message"
					:ref="'message_' + m.id"
					:key="m.id"
					:messageData="m"
					lightMode
					:highlightedWords="[search]"
					:enableWordHighlight="true"
				/>
			</div>

			<div class="noResult" v-if="messages.length == 0 && !searching">
				{{ t("search.no_result", { SEARCH: search }) }}
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { storeChat as useStoreChat } from "@/store/chat/storeChat";
import { useSidePanel } from "@/composables/useSidePanel";
import { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import Utils from "@/utils/Utils";
import {
	computed,
	nextTick,
	onBeforeUnmount,
	onMounted,
	ref,
	shallowRef,
	useTemplateRef,
	watch,
} from "vue";
import { useI18n } from "vue-i18n";
import ClearButton from "../ClearButton.vue";
import ChatMessage from "../messages/ChatMessage.vue";

// Number of results loaded at once
const SEARCH_PAGE_SIZE = 200;
// Number of results added to the display at once
const DISPLAY_CHUNK_SIZE = 50;
// Max number of results displayed at once.
// Results the furthest from the visible area are removed when exceeding it
const DISPLAY_MAX_COUNT = DISPLAY_CHUNK_SIZE * 4;
// More results are displayed when scrolling this close to the top or bottom
const DISPLAY_SCROLL_MARGIN = 500;

const emit = defineEmits<{
	close: [];
}>();

const { t } = useI18n();
const storeChat = useStoreChat();
const rootEl = useTemplateRef<HTMLDivElement>("rootEl");
const holder = useTemplateRef<HTMLDivElement>("holder");
const list = useTemplateRef<HTMLDivElement>("list");
const { open, close: closePanel } = useSidePanel(rootEl, emit, false);

const search = ref<string>("");
const searching = ref(false);
// All results from oldest to newest, only a part of them is displayed
const messages = shallowRef<TwitchatDataTypes.MessageChatData[]>([]);
const displayCount = ref(DISPLAY_CHUNK_SIZE);
// Number of most recent results that aren't displayed, after scrolling up
const displaySkip = ref(0);
const displayedMessages = computed(() => {
	const end = messages.value.length - displaySkip.value;
	return messages.value.slice(Math.max(0, end - displayCount.value), end);
});

let abortController: AbortController | null = null;
let displayingMore = false;

const classes = computed<string[]>(() => {
	let res = ["messagesearch", "sidePanel"];
	if (messages.value.length > 0) res.push("hasResult");
	return res;
});

onMounted(() => {
	watch(
		() => storeChat.searchMessages,
		() => {
			updateList();
		},
	);
	updateList();
	open();
});

onBeforeUnmount(() => {
	abortController?.abort();
});

async function close(): Promise<void> {
	storeChat.doSearchMessages("");
	closePanel();
}

/**
 * Searches in the whole history, from most recent to oldest messages
 */
async function updateList(): Promise<void> {
	abortController?.abort();
	searching.value = false;
	if (storeChat.searchMessages.length === 0) return;

	const { signal } = (abortController = new AbortController());
	searching.value = true;
	search.value = storeChat.searchMessages;
	// Clear current results to make sure items are properly updated.
	// If an item from the prev search is still there with the new search,
	// the highlight wouldn't be updated if we wouldn't remove it first.
	messages.value = [];
	displayCount.value = DISPLAY_CHUNK_SIZE;
	displaySkip.value = 0;
	await nextTick();

	const regexp = getSearchRegexp(search.value);
	const username = search.value.toLowerCase();
	const pages = storeChat.iterateMessageHistory(
		{
			types: [TwitchatDataTypes.TwitchatMessageType.MESSAGE],
			signal,
			filter: (m) =>
				m.type === TwitchatDataTypes.TwitchatMessageType.MESSAGE &&
				//Remove any HTML tag to avoid wrong search results
				(regexp.test(Utils.stripHTMLTags(m.message)) ||
					m.user.displayName?.toLowerCase() == username ||
					m.user.displayNameOriginal?.toLowerCase() == username),
		},
		SEARCH_PAGE_SIZE,
	);
	for await (const page of pages) {
		if (signal.aborted) return;
		const older = page.reverse() as TwitchatDataTypes.MessageChatData[];
		await updateDisplay("first", () => (messages.value = older.concat(messages.value)));
		await fillDisplay();
	}
	if (!signal.aborted) searching.value = false;
}

/**
 * Creates the search regexp.
 * If it's not a valid one, the search is used as a simple text
 */
function getSearchRegexp(value: string): RegExp {
	try {
		return new RegExp(value, "im");
	} catch (_error) {
		return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "im");
	}
}

/**
 * Updates the results while keeping the given message at the same place on screen.
 * Scrolls to the bottom if there were no results yet.
 *
 * @param anchorSide displayed message to keep in place, it must still be there after the update
 */
async function updateDisplay(anchorSide: "first" | "last", update: () => void): Promise<void> {
	const anchor =
		anchorSide === "first" ? list.value?.firstElementChild : list.value?.lastElementChild;
	const prevTop = anchor?.getBoundingClientRect().top ?? 0;
	update();
	await nextTick();
	const el = holder.value;
	if (!el) return;
	if (anchor?.isConnected) el.scrollTop += anchor.getBoundingClientRect().top - prevTop;
	else el.scrollTop = el.scrollHeight;
}

/**
 * Displays more results until there's enough of them above and below the visible area
 */
async function fillDisplay(): Promise<void> {
	if (displayingMore) return;
	displayingMore = true;
	while (
		holder.value &&
		displaySkip.value + displayCount.value < messages.value.length &&
		holder.value.scrollTop < DISPLAY_SCROLL_MARGIN
	) {
		await updateDisplay("first", showOlder);
	}
	while (holder.value && displaySkip.value > 0 && getBottomDistance() < DISPLAY_SCROLL_MARGIN) {
		await updateDisplay("last", showNewer);
	}
	displayingMore = false;
}

/**
 * Displays older results, and removes the most recent ones if there are too many
 */
function showOlder(): void {
	if (displayCount.value < DISPLAY_MAX_COUNT) displayCount.value += DISPLAY_CHUNK_SIZE;
	else displaySkip.value += DISPLAY_CHUNK_SIZE;
}

/**
 * Displays back more recent results, and removes the oldest ones
 */
function showNewer(): void {
	displaySkip.value -= DISPLAY_CHUNK_SIZE;
}

/**
 * Gets the distance between the visible area and the end of the displayed results
 */
function getBottomDistance(): number {
	const el = holder.value;
	return el ? el.scrollHeight - el.clientHeight - el.scrollTop : 0;
}

function onScroll(): void {
	void fillDisplay();
}
</script>

<style scoped lang="less">
.messagesearch {
	.count {
		font-size: 0.7em;
		font-weight: normal;
	}

	.messages {
		gap: 0.25em;
		display: flex;
		flex-direction: column;
		position: relative;
		flex-shrink: 0;

		.message {
			&:nth-child(odd) {
				background-color: rgba(255, 255, 255, 0.05);
				&:hover {
					background-color: rgba(255, 255, 255, 0.2);
				}
			}
		}
	}

	.loader {
		width: 2em;
		height: 2em;
		margin: 0 auto;
		flex-shrink: 0;
	}

	.noResult {
		color: #ffffff;
		opacity: 0.5;
		font-size: 14px;
		font-style: italic;
		text-align: center;
	}
}
</style>
