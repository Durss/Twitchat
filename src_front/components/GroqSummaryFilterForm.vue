<template>
	<div
		:class="{
			groqsummaryfilterform: true,
			'card-item': props.standalone === false,
			primary: props.standalone === false,
		}"
	>
		<ClearButton @click="emit('close')" class="closeBt" v-if="props.standalone === false" />
		<div class="title" v-if="props.standalone === false">{{ t("groq.summarize_title") }}</div>
		<div class="title" v-else>{{ t("groq.summarize_chat_title") }}</div>

		<ParamItem :paramData="param_filter" v-model="modeLocal" noBackground />
		<ParamItem
			v-if="modeLocal == 'duration'"
			:paramData="param_duration"
			v-model="duration"
			noBackground
		/>
		<ParamItem
			v-if="modeLocal == 'count'"
			:paramData="param_count"
			v-model="count"
			noBackground
		/>

		<ToggleBlock :open="false" :title="t('global.advanced_params')" small>
			<div class="advancedParams">
				<ParamItem
					:paramData="param_preprompt_toggle"
					v-model="param_preprompt_toggle.value"
					noBackground
				>
					<ParamItem
						:childLevel="1"
						:paramData="param_preprompt_value"
						v-model="preprompt"
						noBackground
					/>
				</ParamItem>

				<ParamItem
					:paramData="param_ignore_short"
					v-model="param_ignore_short.value"
					noBackground
				/>

				<div class="channelList" v-if="channelList.size > 1">
					<button
						:class="{ channel: true, selected: selectedChannels.includes(chan?.name) }"
						v-for="[key, chan] in channelList"
						:key="chan?.name"
						:style="{ borderColor: chan?.color }"
						v-tooltip="{ content: chan?.name }"
						@click="toggleChannel(chan)"
					>
						<img v-if="chan?.pic" :src="chan.pic" alt="avatar" />
					</button>
				</div>
			</div>
		</ToggleBlock>

		<TTButton
			@click="summarize"
			icon="groq"
			:primary="props.standalone === false"
			:light="props.standalone === false"
			:loading="loading || loadingHistory"
			:disabled="loadingHistory || filteredMessageList.length === 0"
			>{{
				t(
					"groq.summarize_duration_bt",
					{ COUNT: filteredMessageList.length },
					filteredMessageList.length,
				)
			}}</TTButton
		>
	</div>
</template>

<script setup lang="ts">
import { storeAuth as useStoreAuth } from "@/store/auth/storeAuth";
import type { MessageHistoryQuery } from "@/store/chat/messageHistory";
import { storeChat as useStoreChat } from "@/store/chat/storeChat";
import { storeGroq as useStoreGroq } from "@/store/groq/storeGroq";
import { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import { computed, markRaw, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import ClearButton from "./ClearButton.vue";
import ToggleBlock from "./ToggleBlock.vue";
import TTButton from "./TTButton.vue";
import ParamItem from "./params/ParamItem.vue";

type FilterMode = "duration" | "count" | "all";
type ChannelSource = NonNullable<TwitchatDataTypes.AbstractTwitchatMessage["channelSource"]>;

const props = withDefaults(
	defineProps<{
		messageList?: TwitchatDataTypes.ChatMessageTypes[];
		mode?: FilterMode | null;
		filterValue?: number;
		standalone?: boolean;
	}>(),
	{
		messageList: () => [],
		mode: null,
		filterValue: -1,
		standalone: false,
	},
);

const emit = defineEmits<{
	complete: [];
	close: [];
}>();

const { t } = useI18n();
const storeAuth = useStoreAuth();
const storeChat = useStoreChat();
const storeGroq = useStoreGroq();

const modeLocal = ref<FilterMode>("duration");
const loading = ref(false);
const loadingHistory = ref(false);
/**
 * Messages loaded from the whole history for standalone mode.
 * On other modes the given messages are used as is.
 */
const loadedMessages = ref<TwitchatDataTypes.ChatMessageTypes[]>(markRaw([]));
const knownChannels = ref<string[]>([]);
const duration = ref(2 * 60);
const count = ref(10);
const preprompt = ref("");
const selectedChannels = ref<string[]>([]);
const param_filter = ref<TwitchatDataTypes.ParameterData<"duration" | "count">>({
	type: "list",
	value: "duration",
	labelKey: "groq.param_filter",
	icon: "filters",
});
const param_duration = ref<TwitchatDataTypes.ParameterData<number>>({
	type: "duration",
	value: 2 * 60,
	min: 1,
	max: 1000000000,
	labelKey: "groq.param_duration",
	icon: "timer",
});
const param_count = ref<TwitchatDataTypes.ParameterData<number>>({
	type: "number",
	value: 10,
	min: 1,
	max: 100000,
	labelKey: "groq.param_count",
	icon: "number",
});
const param_ignore_short = ref<TwitchatDataTypes.ParameterData<boolean>>({
	type: "boolean",
	value: true,
	labelKey: "groq.param_ignore_short",
	icon: "emote",
});
const param_preprompt_toggle = ref<TwitchatDataTypes.ParameterData<boolean>>({
	type: "boolean",
	value: false,
	labelKey: "groq.param_preprompt",
	icon: "edit",
});
const param_preprompt_value = ref<TwitchatDataTypes.ParameterData<string>>({
	type: "string",
	value: "",
	longText: true,
	placeholderKey: "groq.param_preprompt_placeholder",
});

let historyRequestId = 0;
let historyDebounce = -1;

const filteredMessageList = computed<TwitchatDataTypes.MessageChatData[]>(() => {
	const messageList = props.standalone ? loadedMessages.value : props.messageList;
	const now = Date.now();
	let filtered: TwitchatDataTypes.MessageChatData[] = [];
	for (let i = messageList.length - 1; i > -1; i--) {
		const m = messageList[i]!;
		if (m.type != TwitchatDataTypes.TwitchatMessageType.MESSAGE) continue;
		if (!isChannelSelected(m)) continue;
		if (modeLocal.value == "duration" && now - m.date > duration.value * 1000) break;
		filtered.push(m);
		if (modeLocal.value == "count" && filtered.length >= count.value) break;
	}
	if (param_ignore_short.value.value) {
		filtered = filtered.filter(
			(m) =>
				!m.is_short &&
				m.message.trim().length > 0 &&
				m.message_chunks
					.map((v) => {
						if (v.type != "text" && v.type != "highlight") return "";
						return v.value.replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, "");
					})
					.join(" ")
					.trim().length >= 6,
		);
	}
	return filtered.sort((a, b) => a.date - b.date);
});

const channelList = computed(() => {
	const me = storeAuth.twitch.user;
	const chans = new Map<string, ChannelSource>();
	// Loaded messages may contain channels that aren't on the recent ones
	for (const m of [...props.messageList, ...loadedMessages.value]) {
		if (m.type != TwitchatDataTypes.TwitchatMessageType.MESSAGE) continue;
		if (m.channelSource) chans.set(m.channelSource.name, m.channelSource);
		else
			chans.set(me.login, {
				color: me.color || "#ffffff",
				name: me.login,
				pic: me.avatarPath,
			});
	}
	return chans;
});

function onFilterChange(): void {
	if (!props.standalone) return;
	// Ignore any pending result, it doesn't match the current filters anymore
	historyRequestId++;
	loadingHistory.value = true;
	clearTimeout(historyDebounce);
	historyDebounce = window.setTimeout(() => void loadHistory(), 300);
}

/**
 * Loads the messages matching current filters from the whole history
 */
async function loadHistory(): Promise<void> {
	const requestId = ++historyRequestId;
	loadingHistory.value = true;
	const query: MessageHistoryQuery = {
		types: [TwitchatDataTypes.TwitchatMessageType.MESSAGE],
	};
	if (modeLocal.value == "duration") query.from = Date.now() - duration.value * 1000;
	if (modeLocal.value == "count") {
		query.limit = count.value;
		query.filter = (m) => isChannelSelected(m);
	}
	const messages = await storeChat.getMessageHistory(query);
	if (requestId !== historyRequestId) return;
	loadedMessages.value = markRaw(messages);
	selectNewChannels();
	loadingHistory.value = false;
}

/**
 * Gets if messages of a message's channel should be summarized.
 * Channels that aren't listed yet are selected by default
 */
function isChannelSelected(message: TwitchatDataTypes.ChatMessageTypes): boolean {
	const name = message.channelSource?.name ?? storeAuth.twitch.user.login;
	return selectedChannels.value.includes(name) || !knownChannels.value.includes(name);
}

/**
 * Selects channels that weren't listed until now
 */
function selectNewChannels(): void {
	for (const name of channelList.value.keys()) {
		if (knownChannels.value.includes(name)) continue;
		knownChannels.value.push(name);
		selectedChannels.value.push(name);
	}
}

async function summarize(): Promise<void> {
	loading.value = true;
	try {
		await storeGroq.getSummary(filteredMessageList.value, preprompt.value);
	} catch (e) {
		console.error(e);
		return;
	}
	emit("complete");
	emit("close");
}

function toggleChannel(channel: ChannelSource): void {
	const index = selectedChannels.value.indexOf(channel.name);
	if (index == -1) selectedChannels.value.push(channel.name);
	else selectedChannels.value.splice(index, 1);
	onFilterChange();
}

watch([modeLocal, duration, count], () => onFilterChange());

onMounted(() => {
	selectNewChannels();
	if (props.mode) {
		modeLocal.value = props.mode;
	}
	if (props.filterValue != -1) {
		if (modeLocal.value == "count") count.value = props.filterValue;
		if (modeLocal.value == "duration") duration.value = props.filterValue;
	}
	param_filter.value.listValues = [
		{ value: "duration", labelKey: "groq.param_filter_duration" },
		{ value: "count", labelKey: "groq.param_filter_count" },
		{ value: "all", labelKey: "groq.param_filter_all" },
	];
	if (props.standalone) void loadHistory();
});

onBeforeUnmount(() => {
	clearTimeout(historyDebounce);
	historyRequestId++;
});
</script>

<style scoped lang="less">
.groqsummaryfilterform {
	gap: 0.5em;
	display: flex;
	flex-direction: column;
	position: relative;
	// align-items: center;

	.closeBt {
		padding: 0.5em;
	}

	.title {
		padding: 0 1.5em;
		text-align: center;
		text-wrap: balance;
		line-height: 1.25em;
		white-space: pre-line;
	}

	.paramitem {
		:deep(select) {
			flex-basis: 150px;
		}
	}

	.advancedParams {
		gap: 0.5em;
		display: flex;
		flex-direction: column;
	}

	.channelList {
		gap: 0.25em;
		display: flex;
		flex-wrap: wrap;
		flex-direction: row;
		justify-content: center;
		.channel {
			width: 2em;
			height: 2em;
			border-radius: 50%;
			overflow: hidden;
			border: 0px solid transparent;
			opacity: 0.3;
			transition: all 0.2s;
			img {
				width: 100%;
				height: 100%;
			}

			&.selected {
				opacity: 1;
				border-width: 1px;
			}
		}
	}
}
</style>
