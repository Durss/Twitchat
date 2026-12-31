<template>
	<div class="pollform sidePanel" :class="{ embedMode: triggerMode !== false }" ref="rootEl">
		<div class="head" v-if="triggerMode === false">
			<h1 class="title"><Icon name="poll" class="icon" />{{ t("poll.form.title") }}</h1>
			<ClearButton @click="close()" />
		</div>

		<div class="content">
			<VoiceGlobalCommandsHelper v-if="voiceController" class="voiceHelper" />

			<div class="presets" v-if="pollHistory.length > 0">
				<TTButton
					@click="selectPreset(item)"
					v-for="item in pollHistory"
					v-tooltip="'•' + item.options.join('\n•') + '\n(' + item.duration + 's)'"
					>{{ item.title }}</TTButton
				>
			</div>

			<form class="form" @submit.prevent="submitForm()">
				<template v-if="youtubeAvailable">
					<ParamItem
						v-newflag="{ date: $config.NEW_FLAGS_DATE_V17, id: 'poll.platform' }"
						:paramData="param_twitch"
						v-model="param_twitch.value"
					>
						<div class="card-item alert alreadyRunning" v-if="isActiveTwitchPoll">
							{{ t("poll.form.already_running") }}
						</div>
					</ParamItem>
					<ParamItem
						v-newflag="{
							date: $config.NEW_FLAGS_DATE_V17,
							id: 'poll.platform',
						}"
						:paramData="param_youtube"
						v-model="param_youtube.value"
						:disabled="!youtubeLive"
					>
						<div class="card-item alert alreadyRunning" v-if="isActiveYoutubePoll">
							{{ t("poll.form.already_running") }}
						</div>
						<div class="noLiveRunning" v-if="!youtubeLive">
							{{ t("poll.form.youtube_no_live") }}
						</div>
					</ParamItem>
				</template>

				<ParamItem
					:paramData="param_title"
					v-model="title"
					:autofocus="title == ''"
					:tabindex="1"
					@change="onValueChange()"
				/>

				<div class="card-item answers">
					<label for="poll_answer">{{ t("poll.form.answers") }}</label>

					<div class="field" v-for="(a, index) in maxAnswers" :key="index">
						<input
							type="text"
							id="poll_answer"
							v-model="answers[index]"
							:maxlength="answerMaxLength"
							v-autofocus="index == 0 && title != ''"
							:tabindex="index + 2"
							@change="onValueChange()"
						/>
						<div
							class="len"
							:class="{ error: answers[index]!.length > answerMaxLength }"
						>
							{{ answers[index]!.length }}/{{ answerMaxLength }}
						</div>
					</div>

					<PlaceholderSelector
						class="child placeholders"
						v-if="placeholderList.length > 0"
						copyMode
						:placeholders="placeholderList"
					/>
				</div>
				<ParamItem
					v-if="sendOnTwitch"
					:paramData="param_extraVotes"
					v-model="param_extraVotes.value"
					@change="onValueChange()"
				>
					<ParamItem
						:paramData="param_points"
						@change="onValueChange()"
						v-model="param_points.value"
						noBackground
						class="child"
					/>
				</ParamItem>
				<ParamItem :paramData="param_duration" @change="onValueChange()" />
				<div class="card-item youtubeDuration" v-if="sendOnYoutube">
					<Icon name="youtube" />{{ t("poll.form.youtube_duration") }}
				</div>

				<TTButton
					type="submit"
					v-if="triggerMode === false"
					:loading="loading"
					:disabled="!canSubmit"
					>{{ t("global.start") }}</TTButton
				>
				<div class="errorCard" v-if="error" @click="error = ''">{{ error }}</div>
			</form>

			<OverlayPresenceChecker
				:overlayName="$t('poll.form.overlay_name')"
				overlayType="polls"
			/>
		</div>
	</div>
</template>

<script setup lang="ts">
import { useSidePanel } from "@/composables/useSidePanel";
import DataStore from "@/store/DataStore";
import { storeAuth as useStoreAuth } from "@/store/auth/storeAuth.js";
import { storePoll as useStorePoll } from "@/store/poll/storePoll.js";
import { storeMain as useStoreMain } from "@/store/storeMain";
import {
	TriggerEventPlaceholders,
	type ITriggerPlaceholder,
	type TriggerActionPollData,
	type TriggerData,
} from "@/types/TriggerActionDataTypes";
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import TwitchUtils from "@/utils/twitch/TwitchUtils";
import VoiceController from "@/utils/voice/VoiceController";
import YoutubeHelper from "@/utils/youtube/YoutubeHelper";
import {
	computed,
	onBeforeMount,
	onBeforeUnmount,
	onMounted,
	ref,
	useTemplateRef,
	watch,
} from "vue";
import { useI18n } from "vue-i18n";
import ClearButton from "../ClearButton.vue";
import TTButton from "../TTButton.vue";
import OverlayPresenceChecker from "../channelnotifications/OverlayPresenceChecker.vue";
import ParamItem from "../params/ParamItem.vue";
import PlaceholderSelector from "../params/PlaceholderSelector.vue";
import FormVoiceControllHelper from "../voice/FormVoiceControllHelper";
import VoiceGlobalCommandsHelper from "../voice/VoiceGlobalCommandsHelper.vue";

const props = withDefaults(
	defineProps<{
		triggerMode?: boolean;
		//This is used by the trigger action form.
		action?: TriggerActionPollData;
		triggerData?: TriggerData;
	}>(),
	{
		triggerMode: false,
	},
);

const emit = defineEmits<{ close: [] }>();

const { t } = useI18n();
const storeMain = useStoreMain();
const storePoll = useStorePoll();
const storeAuth = useStoreAuth();
const rootEl = useTemplateRef("rootEl");
const { close } = useSidePanel(rootEl, () => emit("close"), props.triggerMode === false);

const loading = ref(false);
const error = ref("");
const title = ref("");
const answers = ref<string[]>(["", "", "", "", ""]);
const param_title = ref<TwitchatDataTypes.ParameterData<string>>({
	value: "",
	type: "string",
	maxLength: 60,
	labelKey: "poll.form.question",
	placeholderKey: "prediction.form.question_placeholder",
});
const param_extraVotes = ref<TwitchatDataTypes.ParameterData<boolean>>({
	value: false,
	type: "boolean",
	labelKey: "poll.form.additional_votes",
	icon: "add",
});
const param_points = ref<TwitchatDataTypes.ParameterData<number>>({
	value: 100,
	type: "number",
	min: 1,
	max: 99999,
	step: 1,
	icon: "channelPoints",
	labelKey: "poll.form.additional_votes_amount",
});
const param_duration = ref<TwitchatDataTypes.ParameterData<number>>({
	value: 2 * 60,
	type: "duration",
	min: 15,
	max: 1800,
	labelKey: "poll.form.vote_duration",
	icon: "timer",
});
const param_twitch = ref<TwitchatDataTypes.ParameterData<boolean>>({
	value: true,
	type: "boolean",
	label: "Twitch",
	icon: "twitch",
});
const param_youtube = ref<TwitchatDataTypes.ParameterData<boolean>>({
	value: true,
	type: "boolean",
	label: "YouTube",
	icon: "youtube",
});
const placeholderList = ref<ITriggerPlaceholder<any>[]>([]);
const pollHistory = ref<
	{
		title: string;
		duration: number;
		options: string[];
		channelPoints: number;
	}[]
>([]);

const voiceController = ref<FormVoiceControllHelper>();

/**
 * is a youtube live available?
 * If so, we allow to select which platforms to start poll on
 */
const youtubeAvailable = computed(
	() => props.triggerMode === false && YoutubeHelper.instance.connected.value,
);
const youtubeLive = computed(
	() => youtubeAvailable.value && YoutubeHelper.instance.currentLiveChatIds.value.length > 0,
);
const sendOnTwitch = computed(() => !youtubeAvailable.value || param_twitch.value.value);
const sendOnYoutube = computed(() => youtubeAvailable.value && param_youtube.value.value);
const isActiveTwitchPoll = computed(
	() => !!storePoll.activePolls.find((p) => p.platform == "twitch"),
);
const isActiveYoutubePoll = computed(
	() => !!storePoll.activePolls.find((p) => p.platform == "youtube"),
);

const maxAnswers = computed(() => (sendOnYoutube.value ? 4 : 5));
const answerMaxLength = computed(() => (sendOnTwitch.value ? 25 : 35));
const titleMaxLength = computed(() => (sendOnTwitch.value ? 60 : 100));

const validAnswers = computed(() =>
	answers.value.slice(0, maxAnswers.value).filter((v) => v.trim().length > 0),
);
const canSubmit = computed(
	() =>
		(sendOnTwitch.value || sendOnYoutube.value) &&
		title.value.length > 0 &&
		title.value.length <= titleMaxLength.value &&
		validAnswers.value.length >= 2 &&
		validAnswers.value.every((v) => v.length <= answerMaxLength.value),
);

watch(
	titleMaxLength,
	(value) => {
		param_title.value.maxLength = value;
	},
	{ immediate: true },
);

onBeforeMount(() => {
	if (storeMain.tempStoreValue) {
		const titlePrefill = storeMain.tempStoreValue as string;
		if (titlePrefill) title.value = titlePrefill;
		storeMain.tempStoreValue = null;
	}

	if (props.triggerMode !== false) {
		placeholderList.value = param_title.value.placeholderList = TriggerEventPlaceholders(
			props.triggerData!.type,
		);
		if (props.action?.pollData) {
			param_extraVotes.value.value = props.action.pollData.pointsPerVote > 0;
			param_points.value.value = props.action.pollData.pointsPerVote ?? 1;
			param_duration.value.value = props.action.pollData.voteDuration;
			title.value = props.action.pollData.title;
			for (let i = 0; i < props.action.pollData.answers.length; i++) {
				answers.value[i] = props.action.pollData.answers[i]!;
			}
		} else {
			onValueChange();
		}
	} else {
		param_duration.value.value =
			parseInt(DataStore.get(DataStore.POLL_DEFAULT_DURATION)) || 2 * 60;
		TwitchUtils.getPolls().then((polls) => {
			const done: { [key: string]: boolean } = {};
			pollHistory.value = polls
				.map((v) => {
					const options = v.choices.map((c) => c.title);
					const channelPoints = v.channel_points_voting_enabled
						? v.channel_points_per_vote
						: 0;
					let key = v.title + v.duration + channelPoints + options.join(",");
					if (done[key]) return null;
					done[key] = true;
					return { title: v.title, duration: v.duration, channelPoints, options };
				})
				.filter((v) => v != null);
		});
	}
});

onMounted(() => {
	watch(
		() => VoiceController.instance.started.value,
		() => {
			if (VoiceController.instance.started.value && !voiceController.value) {
				voiceController.value = new FormVoiceControllHelper(
					rootEl.value!,
					close,
					submitForm,
				);
			}
		},
	);
});

onBeforeUnmount(() => {
	if (voiceController.value) voiceController.value.dispose();
});

async function submitForm(): Promise<void> {
	if (!canSubmit.value) return;
	loading.value = true;
	error.value = "";

	const options = validAnswers.value;
	const createOnTwitch = sendOnTwitch.value;
	const createOnYoutube = sendOnYoutube.value;
	const prefixErrors = createOnTwitch && createOnYoutube;
	const errors: string[] = [];

	if (createOnTwitch) {
		try {
			const poll = storePoll.activePolls.filter((p) => p.platform == "twitch")[0];
			if (poll) {
				await TwitchUtils.endPoll(poll.id, storeAuth.twitch.user.id);
			}
			await TwitchUtils.createPoll(
				storeAuth.twitch.user.id,
				title.value,
				options,
				param_duration.value.value,
				param_extraVotes.value.value ? param_points.value.value : 0,
			);
			//Don't create it again if the form is submitted back after a YouTube failure
			param_twitch.value.value = false;
		} catch (e: unknown) {
			let message = (e as { message: string }).message;
			if (message.toLowerCase().indexOf("pollalreadyactive") > -1) {
				message = t("error.poll_active");
			} else if (message.toLowerCase().indexOf("illegal_argument") > -1) {
				message = t("error.poll_automod");
			}
			errors.push(prefixErrors ? "Twitch: " + message : message);
		}
	}

	if (createOnYoutube) {
		const polls = storePoll.activePolls.filter((p) => p.platform == "youtube");
		if (polls) {
			for (let i = 0; i < polls.length; i++) {
				await YoutubeHelper.instance.endPoll(polls[i]!.id);
			}
		}
		try {
			await YoutubeHelper.instance.createPoll(
				title.value,
				options,
				param_duration.value.value,
			);
			//Don't create it again if the form is submitted back after a Twitch failure
			param_youtube.value.value = false;
		} catch (e: unknown) {
			const message = (e as Error).message;
			errors.push(prefixErrors ? "YouTube: " + message : message);
		}
	}

	loading.value = false;
	if (errors.length > 0) {
		error.value = errors.join("\n");
		return;
	}
	DataStore.set(DataStore.POLL_DEFAULT_DURATION, param_duration.value.value);
	close();
}

/**
 * Called when any value is changed
 */
function onValueChange(): void {
	if (props.action) {
		if (!param_extraVotes.value.value) {
			param_points.value.value = 0;
		}
		props.action.pollData = {
			title: title.value,
			answers: answers.value.filter((v) => v.length > 0),
			pointsPerVote: param_points.value.value,
			voteDuration: param_duration.value.value,
		};
	}
}

/**
 * Selects a poll's preset
 * @param params
 */
function selectPreset(params: (typeof pollHistory.value)[number]): void {
	param_title.value.value = params.title;
	param_duration.value.value = params.duration;
	param_extraVotes.value.value = params.channelPoints > 0;
	param_points.value.value = params.channelPoints;
	answers.value = params.options.concat();
	while (answers.value.length < 5) {
		answers.value.push("");
	}
}
</script>

<style scoped lang="less">
.pollform {
	.content {
		.presets {
			row-gap: 0.5em;
			column-gap: 0.2em;
			display: flex;
			flex-direction: row;
			flex-wrap: wrap;
			align-items: center;
			justify-content: center;
			max-height: 5em;
			overflow-y: auto;
			min-height: 2em;
		}
		.errorCard {
			white-space: pre-line;
		}
		.youtubeDuration {
			font-size: 0.8em;
			.icon {
				height: 1em;
				margin-right: 0.5em;
				vertical-align: middle;
			}
		}
		form > .card-item {
			.field {
				flex-grow: 1;
				position: relative;
				input {
					width: 100%;
					padding-right: 3em;
				}
				.len {
					font-size: 0.7em;
					position: absolute;
					right: 0.5em;
					top: 50%;
					transform: translateY(-50%);
					&.error {
						color: var(--color-alert);
						font-weight: bold;
					}
				}
			}
			&.answers {
				gap: 5px;
				display: flex;
				flex-direction: column;
				label {
					display: block;
					margin-bottom: 0.5em;
				}
			}

			.alreadyRunning {
				margin-top: 0.25em;
				font-size: 0.9em;
				white-space: pre-line;
				line-height: 1.1em;
			}

			.noLiveRunning {
				text-align: center;
				font-size: 0.8em;
				padding: 0.25em 0;
				margin-top: 0.5em;
				background-image: linear-gradient(
					90deg,
					transparent 0,
					var(--color-secondary-fade) 10%,
					var(--color-secondary-fade) 90%,
					transparent 100%
				);
			}
		}
	}
}
</style>
