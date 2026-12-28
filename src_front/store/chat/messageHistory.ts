import { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import { reactive, toRaw } from "vue";
import Database from "../Database";
import StoreProxy from "../StoreProxy";

export interface MessageHistoryQuery {
	/**
	 * Only get the message with this ID
	 */
	id?: string;
	/**
	 * Only get messages whose "user" prop has this ID
	 */
	userId?: string;
	/**
	 * Only get messages of these types
	 */
	types?: TwitchatDataTypes.TwitchatMessageStringType[];
	/**
	 * Only get chat messages having this property
	 */
	hasProp?: "twitch_gigantifiedEmote" | "twitch_animationId" | "twitch_gif";
	/**
	 * Only get messages sent at this date or after (timestamp in ms)
	 */
	from?: number;
	/**
	 * Only get messages sent at this date or before (timestamp in ms)
	 */
	to?: number;
	/**
	 * Max number of messages to get. Most recent ones are kept
	 */
	limit?: number;
	/**
	 * Custom filter.
	 * May receive raw DB entries whose user isn't the live reactive instance
	 */
	filter?: (message: TwitchatDataTypes.ChatMessageTypes) => boolean;
	/**
	 * Stops reading the DB when aborted, messages found until then are returned.
	 * Only works if a limit is specified
	 */
	signal?: AbortSignal;
}

// Without messages for that long, consider that it's a different stream
const STREAM_GAP_DURATION = 4 * 60 * 60_000;
const STREAM_HISTORY_PAGE_SIZE = 1000;

//Messages restored from DB that aren't on the live list.
//Makes sure the same instance is given to everyone requesting the same message
//so an update made from one place is reflected everywhere, without retaining
//messages that aren't used anymore.
const restoredMessages = new Map<string, WeakRef<TwitchatDataTypes.ChatMessageTypes>>();
const restoredMessagesCleaner = new FinalizationRegistry<string>((id) => {
	//The message may have been restored again since then
	if (!restoredMessages.get(id)?.deref()) restoredMessages.delete(id);
});

/**
 * Gets if a message is the shared instance of a message restored from DB
 */
export function isRestoredMessage(message: TwitchatDataTypes.ChatMessageTypes): boolean {
	const restored = restoredMessages.get(message.id)?.deref();
	return restored !== undefined && toRaw(restored) === toRaw(message);
}

/**
 * Makes sure this message instance is given back if it's requested again from DB
 */
export function registerMessageInstance(message: TwitchatDataTypes.ChatMessageTypes): void {
	if (isRestoredMessage(message)) return;
	restoredMessages.set(message.id, new WeakRef(message));
	restoredMessagesCleaner.register(message, message.id);
}

/**
 * Checks if a message matches the given query
 */
export function isMessageMatchingQuery(
	message: TwitchatDataTypes.ChatMessageTypes,
	query: MessageHistoryQuery,
): boolean {
	if (query.id !== undefined && message.id !== query.id) return false;
	if (query.types && !query.types.includes(message.type)) return false;
	if (query.from !== undefined && message.date < query.from) return false;
	if (query.to !== undefined && message.date > query.to) return false;
	if (query.userId !== undefined) {
		const user = "user" in message ? message.user : undefined;
		if (!user || !("id" in user) || user.id !== query.userId) return false;
	}
	if (
		query.hasProp &&
		(message.type !== TwitchatDataTypes.TwitchatMessageType.MESSAGE || !message[query.hasProp])
	) {
		return false;
	}
	return !query.filter || query.filter(message);
}

/**
 * Query messages from DB or given live message list which contains messages
 * potentially not saved to DB and up to date instances.
 *
 * @param query
 * @param liveMessages messages currently in memory, from oldest to newest
 */
export async function queryMessageHistory(
	query: MessageHistoryQuery,
	liveMessages: TwitchatDataTypes.ChatMessageTypes[],
): Promise<TwitchatDataTypes.ChatMessageTypes[]> {
	const limit = query.limit ?? Infinity;
	if (limit <= 0) return [];

	const dbMessages =
		StoreProxy.params.features.saveHistory.value === false
			? []
			: await Database.instance.queryMessages(query);

	const idToLiveMessage = new Map<string, TwitchatDataTypes.ChatMessageTypes>();
	const result: TwitchatDataTypes.ChatMessageTypes[] = [];
	for (let i = liveMessages.length - 1; i >= 0; i--) {
		const m = liveMessages[i]!;
		idToLiveMessage.set(m.id, m);
		if (result.length < limit && isMessageMatchingQuery(m, query)) result.push(m);
	}

	// Don't spread the list, there can be too many messages for a function call
	const restored = makeMessagesReactive(
		dbMessages.filter((m) => !idToLiveMessage.has(m.id)),
		idToLiveMessage,
	);
	for (const m of restored) result.push(m);
	result.sort((a, b) => a.date - b.date);
	return result.length > limit ? result.slice(-limit) : result;
}

/**
 * Reads the history page by page, from most recent to oldest message.
 * Use this to go through lots of messages without loading them all at once.
 *
 * @param query
 * @param liveMessages messages currently in memory, from oldest to newest
 * @param pageSize max number of messages per page
 */
export async function* iterateMessageHistory(
	query: Omit<MessageHistoryQuery, "limit">,
	liveMessages: TwitchatDataTypes.ChatMessageTypes[],
	pageSize: number,
): AsyncGenerator<TwitchatDataTypes.ChatMessageTypes[], void> {
	const ids = new Set<string>();
	// Always specify a date so messages are sorted by date instead of insertion order
	let to = query.to ?? Infinity;
	while (!query.signal?.aborted) {
		const messages = await queryMessageHistory({ ...query, to, limit: pageSize }, liveMessages);
		if (query.signal?.aborted) return;

		// Pages overlap to not miss messages sent at the exact same date
		const page = messages.filter((m) => !ids.has(m.id)).reverse();
		if (page.length === 0) return;
		for (const m of page) ids.add(m.id);
		to = page.at(-1)!.date;
		yield page;

		if (messages.length < pageSize) return;
	}
}

/**
 * Gets all the messages of the current stream, or of the last one if offline.
 *
 * If the start date isn't known, history is parsed until there's a 4h gap between two messages.
 *
 * @param liveMessages messages currently in memory, from oldest to newest
 * @param startDate date of the stream start, if known
 * @param filter only keep messages matching this filter. Ignored ones don't count when looking for a gap
 */
export async function queryStreamHistory(
	liveMessages: TwitchatDataTypes.ChatMessageTypes[],
	startDate?: number,
	filter?: MessageHistoryQuery["filter"],
): Promise<TwitchatDataTypes.ChatMessageTypes[]> {
	if (startDate) return queryMessageHistory({ from: startDate, filter }, liveMessages);

	// From most recent to oldest
	const result: TwitchatDataTypes.ChatMessageTypes[] = [];
	let prevDate: number | undefined;
	const pages = iterateMessageHistory({ filter }, liveMessages, STREAM_HISTORY_PAGE_SIZE);
	for await (const page of pages) {
		for (const m of page) {
			if (prevDate !== undefined && prevDate - m.date > STREAM_GAP_DURATION) {
				return result.reverse();
			}
			prevDate = m.date;
			result.push(m);
		}
	}
	return result.reverse();
}

/**
 * Takes a DB message entry and make it reactive again with a live user ref
 *
 * @param messages raw DB entries
 * @param idToLive messages currently in memory
 */
function makeMessagesReactive(
	messages: TwitchatDataTypes.ChatMessageTypes[],
	idToLive: Map<string, TwitchatDataTypes.ChatMessageTypes>,
): TwitchatDataTypes.ChatMessageTypes[] {
	if (messages.length === 0) return [];

	const getUserKey = (user: TwitchatDataTypes.TwitchatUser) => user.platform + "_" + user.id;
	const knownUsers = new Set(StoreProxy.users.users.map(getUserKey));
	const restored: TwitchatDataTypes.ChatMessageTypes[] = [];

	// Parse from most recent to oldest so users get their most recent color
	const sorted = messages.concat().sort((a, b) => b.date - a.date);
	for (const raw of sorted) {
		const existing = restoredMessages.get(raw.id)?.deref();
		if (existing) {
			restored.push(existing);
			continue;
		}

		const message = reactive(raw) as TwitchatDataTypes.ChatMessageTypes;
		const userProps = TwitchatDataTypes.GetUserFromMessage(message);
		if (userProps) {
			const { user, override } = userProps;
			const liveUser = StoreProxy.users.getUserFrom(
				message.platform,
				message.channel_id,
				user.id,
				user.login,
				user.displayNameOriginal || user.displayName,
				undefined,
				undefined,
				undefined,
				undefined,
				false,
			);
			// Don't replace the current color of a known user by an old one
			const key = getUserKey(liveUser);
			if (!knownUsers.has(key)) {
				knownUsers.add(key);
				if (user.color) liveUser.color = user.color;
			}
			override(liveUser);
		}

		registerMessageInstance(message);
		restored.push(message);
	}

	// get reactive instance of a message. Used to restore message answers.
	const getReactiveInstance = (message: TwitchatDataTypes.MessageChatData) => {
		const instance = idToLive.get(message.id) ?? restoredMessages.get(message.id)?.deref();
		return instance?.type === TwitchatDataTypes.TwitchatMessageType.MESSAGE
			? instance
			: message;
	};
	// Restore answers within messages
	for (const m of restored) {
		if (m.type !== TwitchatDataTypes.TwitchatMessageType.MESSAGE) continue;
		if (m.answersTo) m.answersTo = getReactiveInstance(m.answersTo);
		if (m.directlyAnswersTo) m.directlyAnswersTo = getReactiveInstance(m.directlyAnswersTo);
		if (m.answers?.length > 0) m.answers = m.answers.map(getReactiveInstance);
	}

	return restored;
}
