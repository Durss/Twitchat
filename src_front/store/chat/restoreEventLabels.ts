import { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import type { LabelItemPlaceholderTag } from "@/types/ILabelOverlayData";
import StoreProxy from "../StoreProxy";
import type { MessageHistoryQuery } from "./messageHistory";

type UserLabelPrefix =
	| "POWER_UP_GIANTIFIED"
	| "POWER_UP_CELEBRATION"
	| "POWER_UP_CUSTOM"
	| "POWER_UP_MESSAGE"
	| "GIF"
	| "CHEER"
	| "REWARD"
	| "RAID"
	| "SUB"
	| "SUBGIFT"
	| "SUB_GENERIC"
	| "SUBGIFT_GENERIC";

function setLabel(key: LabelItemPlaceholderTag, value: string | number): void {
	void StoreProxy.labels.updateLabelValue(key, value);
}

function setUserLabels(prefix: UserLabelPrefix, user: TwitchatDataTypes.TwitchatUser): void {
	setLabel(`${prefix}_ID`, user.id);
	setLabel(`${prefix}_NAME`, user.displayNameOriginal);
	void StoreProxy.labels.updateLabelValue(`${prefix}_AVATAR`, user.avatarPath || "", user.id);
}

/**
 * Live events of remote channels don't update the labels, ignore them here as well
 */
function isFromOwnChannel(message: TwitchatDataTypes.ChatMessageTypes): boolean {
	if (message.platform !== "twitch") return true;
	const channelId = message.twitchSharedChatSourceId || message.channel_id;
	return channelId === StoreProxy.auth.twitch.user.id;
}

/**
 * Gets the most recent message matching the query
 */
async function getLast(
	query: MessageHistoryQuery,
): Promise<TwitchatDataTypes.ChatMessageTypes | undefined> {
	const [message] = await StoreProxy.chat.getMessageHistory({
		...query,
		limit: 1,
		filter: (m) => isFromOwnChannel(m) && (!query.filter || query.filter(m)),
	});
	return message;
}

/**
 * Restores the "last event" labels (last sub, last raid, ...) from the history
 */
export async function restoreEventLabels(): Promise<void> {
	const Types = TwitchatDataTypes.TwitchatMessageType;

	const [
		giantEmote,
		celebration,
		customPowerUp,
		animated,
		gif,
		cheer,
		reward,
		raid,
		sub,
		subgift,
		youtubeSub,
		youtubeSubgift,
	] = await Promise.all([
		getLast({ hasProp: "twitch_gigantifiedEmote" }),
		getLast({ types: [Types.TWITCH_CELEBRATION] }),
		getLast({ types: [Types.CUSTOM_POWER_UP] }),
		getLast({ hasProp: "twitch_animationId" }),
		getLast({ hasProp: "twitch_gif" }),
		getLast({ types: [Types.CHEER] }),
		getLast({ types: [Types.REWARD] }),
		getLast({ types: [Types.RAID] }),
		getLast({
			types: [Types.SUBSCRIPTION],
			filter: (m) => m.type === Types.SUBSCRIPTION && !m.is_gift,
		}),
		getLast({
			types: [Types.SUBSCRIPTION],
			filter: (m) => m.type === Types.SUBSCRIPTION && !!m.is_gift,
		}),
		getLast({ types: [Types.YOUTUBE_SUBSCRIPTION] }),
		getLast({ types: [Types.YOUTUBE_SUBGIFT] }),
	]);

	if (giantEmote?.type === Types.MESSAGE) {
		const code = giantEmote.twitch_gigantifiedEmote;
		const emote = giantEmote.message_chunks.findLast(
			(v) => v.type == "emote" && v.value == code,
		);
		setUserLabels("POWER_UP_GIANTIFIED", giantEmote.user);
		setLabel("POWER_UP_GIANTIFIED_CODE", emote?.value || "");
		setLabel("POWER_UP_GIANTIFIED_IMAGE", emote?.emoteHD || "");
	}

	if (celebration?.type === Types.TWITCH_CELEBRATION) {
		setUserLabels("POWER_UP_CELEBRATION", celebration.user);
		setLabel("POWER_UP_CELEBRATION_CODE", celebration.emoteID);
		setLabel("POWER_UP_CELEBRATION_IMAGE", celebration.emoteURL);
	}

	if (customPowerUp?.type === Types.CUSTOM_POWER_UP) {
		setUserLabels("POWER_UP_CUSTOM", customPowerUp.user);
		setLabel("POWER_UP_CUSTOM_TITLE", customPowerUp.powerUpTitle);
		setLabel("POWER_UP_CUSTOM_COST", customPowerUp.cost);
	}

	if (animated?.type === Types.MESSAGE) {
		setUserLabels("POWER_UP_MESSAGE", animated.user);
	}

	if (gif?.type === Types.MESSAGE) updateGifLabels(gif);

	if (cheer?.type === Types.CHEER) {
		setUserLabels("CHEER", cheer.user);
		setLabel("CHEER_AMOUNT", cheer.bits);
	}

	if (reward?.type === Types.REWARD) {
		setUserLabels("REWARD", reward.user);
		setLabel("REWARD_ICON", reward.reward.icon.hd || reward.reward.icon.sd);
		setLabel("REWARD_TITLE", reward.reward.title);
	}

	if (raid?.type === Types.RAID) {
		setUserLabels("RAID", raid.user);
		setLabel("RAID_COUNT", raid.viewers);
	}

	if (sub?.type === Types.SUBSCRIPTION) {
		setUserLabels("SUB", sub.user);
		setLabel("SUB_TIER", sub.tier);
		setLabel("SUB_MONTHS_TOTAL", sub.totalSubDuration);
		setLabel("SUB_MONTHS_STREAK", sub.streakMonths);
		setLabel("SUB_MONTHS_PREPAID", sub.months);
	}

	if (subgift?.type === Types.SUBSCRIPTION) {
		setUserLabels("SUBGIFT", subgift.user);
		setLabel("SUBGIFT_TIER", subgift.tier);
		setLabel("SUBGIFT_COUNT", subgift.gift_count || 1);
	}

	//Generic labels are shared by Twitch and YouTube, only override their saved
	//value if nothing happened on YouTube since the last Twitch event
	const subgiftDate = subgift?.date ?? 0;
	const youtubeSubgiftDate = youtubeSubgift?.date ?? 0;
	if (subgift?.type === Types.SUBSCRIPTION && subgiftDate >= youtubeSubgiftDate) {
		setUserLabels("SUBGIFT_GENERIC", subgift.user);
		setLabel("SUBGIFT_GENERIC_TIER", subgift.tier);
		setLabel("SUBGIFT_GENERIC_COUNT", subgift.gift_count || 1);
	}

	const lastSub = (sub?.date ?? 0) >= subgiftDate ? sub : subgift;
	const youtubeDate = Math.max(youtubeSub?.date ?? 0, youtubeSubgiftDate);
	if (lastSub?.type === Types.SUBSCRIPTION && lastSub.date >= youtubeDate) {
		setUserLabels("SUB_GENERIC", lastSub.user);
		setLabel("SUB_GENERIC_TIER", lastSub.tier);
	}
}

/**
 * Updates the "last GIF" label placeholders from a message containing a GIF
 */
export function updateGifLabels(message: TwitchatDataTypes.MessageChatData): void {
	if (!message.twitch_gif) return;
	setUserLabels("GIF", message.user);
	setLabel("GIF_IMAGE", message.twitch_gif.url);
	setLabel("GIF_DESCRIPTION", message.twitch_gif.description);
}
