<template>
	<div class="holder" translate="no">
		<img
			v-if="
				messageData.channelSource?.pic &&
				storeParams.appearance.multiChatAvatar.value === true
			"
			class="avatar"
			v-tooltip="messageData.channelSource.name"
			:style="{ color: messageData.channelSource.color + '99' }"
			:src="messageData.channelSource.pic"
		/>

		<template
			v-if="
				(storeParams.appearance.multiChatAvatar.value === false ||
					storeParams.appearance.multiChatColor.value === true) &&
				messageData.channelSource
			"
		>
			<span class="border" :style="{ color: messageData.channelSource.color + '99' }"></span>

			<span
				class="side"
				v-if="storeParams.appearance.multiChatAvatar.value !== true"
				v-tooltip="messageData.channelSource.name"
				:style="{ color: messageData.channelSource.color }"
			></span>
		</template>

		<component
			v-if="componentRef"
			class="message"
			:is="componentRef"
			:messageData="messageData"
			:data-msg-time="showTime ? true : null"
			@showConversation="$emit('showConversation', $event)"
			@showUserMessages="$emit('showUserMessages', $event)"
			@onRead="
				(m: TwitchatDataTypes.ChatMessageTypes, e: MouseEvent) => $emit('onRead', m, e)
			"
			@openFilters="$emit('openFilters', $event)"
			@onOverMessage="$emit('onOverMessage', $event)"
			@unscheduleMessageOpen="$emit('unscheduleMessageOpen', $event)"
			@setCustomActivities="$emit('setCustomActivities', $event)"
			:colIndex="colIndex"
			:lightMode="lightMode"
			:childrenList="childrenList"
			:disableConversation="disableConversation"
			:disableAnswerParent="disableAnswerParent"
		/>
		<div v-else class="message card-item secondary">
			No compontent found for type: <strong>{{ messageData.type }}</strong>
		</div>

		<MessageTime class="time" v-if="showTime" :messageData="props.messageData" />
	</div>
</template>

<script setup lang="ts">
import ChatMessage from "@/components/messages/ChatMessage.vue";
import { storeParams as useStoreParams } from "@/store/params/storeParams";
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import { computed, type Component as VueComponent } from "vue";
import ChatAd from "./ChatAd.vue";
import ChatAdBreakStarted from "./ChatAdBreakStarted.vue";
import ChatAutobanJoin from "./ChatAutobanJoin.vue";
import ChatAutomodTermsUpdate from "./ChatAutomodTermsUpdate.vue";
import ChatBan from "./ChatBan.vue";
import ChatBingoResult from "./ChatBingoResult.vue";
import ChatBidWarResult from "./ChatBidWarResult.vue";
import ChatBits from "./ChatBits.vue";
import ChatCelebration from "./ChatCelebration.vue";
import ChatChatCommandUpdate from "./ChatChatCommandUpdate.vue";
import ChatChatPollResult from "./ChatChatPollResult.vue";
import ChatClear from "./ChatClear.vue";
import ChatCommunityBoost from "./ChatCommunityBoost.vue";
import ChatCommunityChallengeContribution from "./ChatCommunityChallengeContribution.vue";
import ChatConnect from "./ChatConnect.vue";
import ChatCountdownResult from "./ChatCountdownResult.vue";
import ChatCustomMessage from "./ChatCustomMessage.vue";
import ChatCustomPowerUp from "./ChatCustomPowerUp.vue";
import ChatCustomTrainSummary from "./ChatCustomTrainSummary.vue";
import ChatFollow from "./ChatFollow.vue";
import ChatFollowbotEvents from "./ChatFollowbotEvents.vue";
import ChatGiantEmote from "./ChatGiantEmote.vue";
import ChatHateRaid from "./ChatHateRaid.vue";
import ChatHistorySplitter from "./ChatHistorySplitter.vue";
import ChatHypeChatMessage from "./ChatHypeChatMessage.vue";
import ChatHypeTrainCooldown from "./ChatHypeTrainCooldown.vue";
import ChatHypeTrainResult from "./ChatHypeTrainResult.vue";
import ChatJoinLeave from "./ChatJoinLeave.vue";
import ChatKofiEvent from "./ChatKofiEvent.vue";
import ChatLowTrustTreatment from "./ChatLowTrustTreatment.vue";
import ChatManyReplies from "./ChatManyReplies.vue";
import ChatMessageClipPending from "./ChatMessageClipPending.vue";
import ChatModiversary from "./ChatModiversary.vue";
import ChatNotice from "./ChatNotice.vue";
import ChatPatreonEvent from "./ChatPatreonEvent.vue";
import ChatPinNotice from "./ChatPinNotice.vue";
import ChatPollResult from "./ChatPollResult.vue";
import ChatPredictionResult from "./ChatPredictionResult.vue";
import ChatPrivateModerator from "./ChatPrivateModerator.vue";
import ChatQuizResult from "./ChatQuizResult.vue";
import ChatRaffleResult from "./ChatRaffleResult.vue";
import ChatRaid from "./ChatRaid.vue";
import ChatReward from "./ChatReward.vue";
import ChatRoomSettings from "./ChatRoomSettings.vue";
import ChatScopeRequester from "./ChatScopeRequester.vue";
import ChatSharedChatSession from "./ChatSharedChatSession.vue";
import ChatShoutout from "./ChatShoutout.vue";
import ChatStreamelementsEvent from "./ChatStreamelementsEvent.vue";
import ChatStreamlabsEvent from "./ChatStreamlabsEvent.vue";
import ChatStreamlootsCard from "./ChatStreamlootsCard.vue";
import ChatStreamlootsEvent from "./ChatStreamlootsEvent.vue";
import ChatStreamOnOff from "./ChatStreamOnOff.vue";
import ChatStreamSocketAction from "./ChatStreamSocketAction.vue";
import ChatSubscription from "./ChatSubscription.vue";
import ChatSuspendedTriggerStack from "./ChatSuspendedTriggerStack.vue";
import ChatTikTokGift from "./ChatTikTokGift.vue";
import ChatTikTokLike from "./ChatTikTokLike.vue";
import ChatTikTokShare from "./ChatTikTokShare.vue";
import ChatTikTokSub from "./ChatTikTokSub.vue";
import ChatTiltifyEvent from "./ChatTiltifyEvent.vue";
import ChatTimerResult from "./ChatTimerResult.vue";
import ChatTipeeeEvent from "./ChatTipeeeEvent.vue";
import ChatTrackAddedToQueue from "./ChatTrackAddedToQueue.vue";
import ChatTrackStart from "./ChatTrackStart.vue";
import ChatTwitchCharityDonation from "./ChatTwitchCharityDonation.vue";
import ChatUnban from "./ChatUnban.vue";
import ChatUnbanRequest from "./ChatUnbanRequest.vue";
import ChatWarnAcknowledgment from "./ChatWarnAcknowledgment.vue";
import ChatWarnUser from "./ChatWarnUser.vue";
import ChatWatchStreak from "./ChatWatchStreak.vue";
import ChatYoutubeJewelsGift from "./ChatYoutubeJewelsGift.vue";
import ChatYoutubeSubgift from "./ChatYoutubeSubgift.vue";
import ChatYoutubeSubscription from "./ChatYoutubeSubscription.vue";
import ChatYoutubeSuperChat from "./ChatYoutubeSuperChat.vue";
import ChatYoutubeSuperSticker from "./ChatYoutubeSuperSticker.vue";
import MessageTime from "./MessageTime.vue";

const props = withDefaults(
	defineProps<{
		messageData: TwitchatDataTypes.ChatMessageTypes;
		colIndex?: number;
		lightMode?: boolean;
		childrenList?: TwitchatDataTypes.ChatMessageTypes[];
		disableConversation?: boolean;
		disableAnswerParent?: boolean;
		disableDate?: boolean;
	}>(),
	{
		childrenList: () => [],
	},
);

const emit = defineEmits<{
	onRead: [m: TwitchatDataTypes.ChatMessageTypes, e: MouseEvent];
	showConversation: [event: any];
	showUserMessages: [event: any];
	unscheduleMessageOpen: [event: any];
	setCustomActivities: [event: any];
	openFilters: [event: any];
	onOverMessage: [event: any];
}>();

const storeParams = useStoreParams();
const noTimeTypes: TwitchatDataTypes.TwitchatMessageStringType[] = ["history_splitter"];

const showTime = computed(
	() =>
		!noTimeTypes.includes(props.messageData.type) &&
		storeParams.appearance.displayTime.value &&
		props.disableDate !== true,
);

// Utility type to extract keys where value is literally true
type KeysWithTrueValue<T> = keyof {
	[K in keyof T as T[K] extends true ? K : never]: T[K];
};

type ExpectedTypes = KeysWithTrueValue<typeof TwitchatDataTypes.DisplayableMessageTypes>;

const componentRef = computed<VueComponent | null>(() => {
	const map: { [key in ExpectedTypes]: VueComponent } = {
		twitchat_ad: ChatAd,
		join: ChatJoinLeave,
		leave: ChatJoinLeave,
		following: ChatFollow,
		raid: ChatRaid,
		message: ChatMessage,
		whisper: ChatMessage,
		notice: ChatNotice,
		poll: ChatPollResult,
		chat_poll: ChatChatPollResult,
		prediction: ChatPredictionResult,
		bingo: ChatBingoResult,
		raffle: ChatRaffleResult,
		countdown: ChatCountdownResult,
		timer: ChatTimerResult,
		hype_train_cooled_down: ChatHypeTrainCooldown,
		hype_train_summary: ChatHypeTrainResult,
		followbot_list: ChatFollowbotEvents,
		room_settings: ChatRoomSettings,
		clear_chat: ChatClear,
		shoutout: ChatShoutout,
		low_trust_treatment: ChatLowTrustTreatment,
		pinned: ChatPinNotice,
		unpinned: ChatPinNotice,
		ban: ChatBan,
		youtube_ban: ChatBan,
		unban: ChatUnban,
		stream_online: ChatStreamOnOff,
		stream_offline: ChatStreamOnOff,
		clip_pending_publication: ChatMessageClipPending,
		scope_request: ChatScopeRequester,
		community_boost_complete: ChatCommunityBoost,
		shared_chat_session: ChatSharedChatSession,
		cheer: ChatBits,
		subscription: ChatSubscription,
		reward: ChatReward,
		community_challenge_contribution: ChatCommunityChallengeContribution,
		autoban_join: ChatAutobanJoin,
		user_watch_streak: ChatWatchStreak,
		hype_chat: ChatHypeChatMessage,
		ad_break_start_chat: ChatAdBreakStarted,
		history_splitter: ChatHistorySplitter,
		music_added_to_queue: ChatTrackAddedToQueue,
		music_start: ChatTrackStart,
		custom: ChatCustomMessage,
		streamlabs: ChatStreamlabsEvent,
		streamelements: ChatStreamelementsEvent,
		kofi: ChatKofiEvent,
		tipeee: ChatTipeeeEvent,
		tiltify: ChatTiltifyEvent,
		patreon: ChatPatreonEvent,
		unban_request: ChatUnbanRequest,
		twitch_celebration: ChatCelebration,
		blocked_terms: ChatAutomodTermsUpdate,
		hate_raid: ChatHateRaid,
		warn_chatter: ChatWarnUser,
		warn_acknowledge: ChatWarnAcknowledgment,
		super_chat: ChatYoutubeSuperChat,
		super_sticker: ChatYoutubeSuperSticker,
		youtube_subscription: ChatYoutubeSubscription,
		youtube_subgift: ChatYoutubeSubgift,
		tiktok_sub: ChatTikTokSub,
		tiktok_gift: ChatTikTokGift,
		tiktok_like: ChatTikTokLike,
		tiktok_share: ChatTikTokShare,
		suspended_trigger_stack: ChatSuspendedTriggerStack,
		twitch_charity_donation: ChatTwitchCharityDonation,
		private_mod_message: ChatPrivateModerator,
		connect: ChatConnect,
		disconnect: ChatConnect,
		gigantified_emote: ChatGiantEmote,
		custom_train_summary: ChatCustomTrainSummary,
		bid_war_result: ChatBidWarResult,
		streamsocket_action: ChatStreamSocketAction,
		streamloots_card: ChatStreamlootsCard,
		streamloots_purchase: ChatStreamlootsEvent,
		streamloots_reaction: ChatStreamlootsEvent,
		streamloots_emote: ChatStreamlootsEvent,
		many_replies: ChatManyReplies,
		quiz_complete: ChatQuizResult,
		custom_power_up: ChatCustomPowerUp,
		user_modiversary: ChatModiversary,
		youtube_jewels_gift: ChatYoutubeJewelsGift,
		chat_command_update: ChatChatCommandUpdate,
	};
	if (!Object.hasOwn(map, props.messageData.type)) {
		console.warn("MISSING MESSAGE COMPONENT FOR TYPE:", props.messageData.type);
		return null;
	}
	return map[props.messageData.type as ExpectedTypes];
});
</script>
<style scoped lang="less">
.holder {
	position: relative;
	display: flex;
	flex-direction: row;
	justify-content: stretch;
	width: 100%;

	.border {
		position: absolute;
		width: 65%;
		height: 100%;
		flex-shrink: 0;
		flex-grow: 0;
		opacity: 0.35;
		background-image: linear-gradient(to right, currentColor 0%, transparent 100%);
		z-index: -1;
	}

	.side {
		width: 4px;
		opacity: 0.35;
		flex-shrink: 0;
		background-color: currentColor;
	}

	.avatar {
		border-radius: 50%;
		height: 1.5em;
		align-self: center;
		outline: 1px solid currentColor;
		padding: 1px;
	}

	.message {
		width: 100%;
		min-width: 0;
		position: relative;

		&[data-msg-time]:not(.highlight):not(:has(.messageWithTime))::after,
		&[data-msg-time]:deep(
				.messageWithTime:not(
					:has(~ .messageWithTime, ~ * .messageWithTime),
					[data-msg-time] :has(~ .messageWithTime, ~ * .messageWithTime) *
				)
			)::after {
			content: "00:00";
			display: inline;
			visibility: hidden;
			font-size: 0.9em;
			font-family: var(--font-roboto);
			margin-right: 4px;
			pointer-events: none;
		}

		&[data-msg-time].highlight:not(:has(.messageWithTime)) {
			padding-bottom: 1.5em;
		}
	}

	.time {
		position: absolute;
		bottom: 0.5em;
		right: 0.5em;
		pointer-events: none;
	}

	&:has(.highlight:not(:has(.messageWithTime))) {
		.time {
			bottom: 0.25em;
		}
	}
}
</style>
