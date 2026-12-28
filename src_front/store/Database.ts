import { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import { toast } from "@/utils/toast/toast";
import * as Sentry from "@sentry/vue";
import { toRaw } from "vue";
import { isMessageMatchingQuery, type MessageHistoryQuery } from "./chat/messageHistory";
import StoreProxy from "./StoreProxy";

type EmojiShortcodeEntry = TwitchatDataTypes.Emoji;

/**
 * Indexes of the messages table, with the property they're based on.
 * Messages that don't have the property aren't part of the index.
 *
 * DB_VERSION must be incremented when adding one
 */
const MESSAGE_INDEXES = {
	userId: "user.id",
	date: "date",
	type: "type",
	twitch_gigantifiedEmote: "twitch_gigantifiedEmote",
	twitch_animationId: "twitch_animationId",
	twitch_gif: "twitch_gif.url",
} as const;

/**
 * Created : 28/07/2023
 */
export default class Database {
	public static MESSAGES_TABLE: string = "messages";
	public static GROQ_HISTORY_TABLE: string = "groqHistory";
	public static EMOJI_SHORTCODES_TABLE: string = "emojiShortcodes";

	private static _instance: Database;

	private DB_VERSION: number = 10;

	private _dbConnection!: IDBOpenDBRequest;
	private _messageStore!: IDBObjectStore;
	private _groqStore!: IDBObjectStore;
	private _db!: IDBDatabase;
	private _cleanTimeout: number = -1;
	private _maxMessageRecords: number = 50_000;
	private _maxGroqRecords: number = 500;
	private _ready: boolean = true;
	private _pendingConnection: Promise<void> | null = null;
	private _quotaWarned: boolean = false;
	private _versionUpgraded: boolean = false;
	private _updateDebounceDelay: number = 500;
	private _updateMaxDelay: number = 5000;
	private _pendingUpdates: Map<string, PendingMessageUpdate> = new Map();
	private _unloadHandlerSet: boolean = false;
	private _reconnectAttempts: number = 0;
	private _maxReconnectAttempts: number = 5;

	constructor() {}

	/********************
	 * GETTER / SETTERS *
	 ********************/
	static get instance(): Database {
		if (!Database._instance) {
			Database._instance = new Database();
		}
		return Database._instance;
	}

	/******************
	 * PUBLIC METHODS *
	 ******************/
	public async connect(): Promise<void> {
		if (this._db && this._ready) return Promise.resolve();

		// Force save on page unload
		if (!this._unloadHandlerSet) {
			this._unloadHandlerSet = true;
			window.addEventListener("pagehide", () => this.flushMessageUpdates());
		}

		this._pendingConnection = new Promise((resolve, _reject) => {
			this._dbConnection = window.indexedDB.open("Twitchat", this.DB_VERSION);
			this._dbConnection.onerror = (event) => {
				this._pendingConnection = null;
				console.log(event);
				StoreProxy.common.alert(
					"[IndexedDB] An error occurred when connecting to local database: " +
						((event.target as any)?.errorCode || (event.target as any)?.error?.message),
				);
			};
			this._dbConnection.onsuccess = async (event) => {
				this._pendingConnection = null;
				if (event.type != "success") {
					StoreProxy.common.alert(
						"[IndexedDB] An error occurred when connecting to local database: " +
							((event.target as any)?.errorCode || event.type),
					);
					return;
				}
				this._db = (event.target as any)?.result;
				this.bindConnectionHandlers(this._db);
				this._ready = true;
				if (this._versionUpgraded) {
					// await this.clearMessages();
					// await this.clearGroqHistory();
				} else {
					try {
						//These should remain within the onupgradeneeded() callback but for some
						//reason it sometimes failed to create a new table after a version upgrade
						//while still upgrading the DB version.
						//This stuck the users with a missing table.
						//So as a fallback, we create tables here if they don't exist.
						// [EDIT] IndexedDB doesn't allow to create tables outside of onupgradeneeded
						// await this.createMessageTable();
						// await this.createGroqTable();

						this.limitMessageCount();
						this.limitGroqCount();
					} catch (error) {
						const tables = Array.from(this._db.objectStoreNames);
						const version = this._db.version;
						// Avoid blocking app start if an error occurs.
						// this would lead to requesting user to authenticated back
						console.error(error);
						Sentry.captureException(error);
						Sentry.captureMessage(
							"Database init error " +
								(error as Error).message +
								". Available tables: " +
								tables.join(", ") +
								". DB version: " +
								version,
						);
					}
				}
				resolve();
			};
			this._dbConnection.onupgradeneeded = (event) => {
				//DB can't be used until onsuccess is called
				this._ready = false;
				this._db = (event.target as any)?.result;
				this.bindConnectionHandlers(this._db);
				this.createMessageTable(this._dbConnection.transaction!);
				this.createGroqTable();
				this.createEmojiShortcodesTable();
				this._versionUpgraded = (event.newVersion || 0) > event.oldVersion;
			};
		});
		return this._pendingConnection;
	}

	/**
	 * Get all chat messages from the DB
	 */
	public async getMessageList(): Promise<TwitchatDataTypes.ChatMessageTypes[]> {
		if (!this._db || !this._ready) return [];
		return new Promise((resolve, _reject) => {
			const query = this._db
				.transaction(Database.MESSAGES_TABLE, "readonly")
				.objectStore(Database.MESSAGES_TABLE)
				.getAll();
			query.addEventListener("success", (event) => {
				const result =
					((event.target as IDBRequest).result as TwitchatDataTypes.ChatMessageTypes[]) ||
					[];
				resolve(result);
			});
			query.addEventListener("error", (event) => {
				console.error("Get message list error");
				console.error(event);
				resolve([]);
			});
		});
	}

	/**
	 * Get raw messages matching a query, in no specific order.
	 *
	 * Don't use this directly, use StoreProxy.chat.getMessageHistory() that
	 * restores the messages and includes the ones that aren't on DB.
	 *
	 * @param query
	 */
	public async queryMessages(
		query: MessageHistoryQuery,
	): Promise<TwitchatDataTypes.ChatMessageTypes[]> {
		if ((!this._db || !this._ready) && this._pendingConnection) await this._pendingConnection;
		if (!this._db || !this._ready) return [];

		//Make sure we don't read outdated data
		this.flushMessageUpdates();

		return new Promise((resolve) => {
			const onError = (error: unknown) => {
				console.error("Query messages error");
				console.error(error);
				resolve([]);
			};

			try {
				const store = this._db
					.transaction(Database.MESSAGES_TABLE, "readonly")
					.objectStore(Database.MESSAGES_TABLE);

				//Use the most selective index, remaining criteria are checked on the results
				let source: IDBObjectStore | IDBIndex = store;
				let range: IDBKeyRange | null = null;
				if (query.id !== undefined) {
					source = store.index("id");
					range = IDBKeyRange.only(query.id);
				} else if (query.userId !== undefined) {
					source = store.index("userId");
					range = IDBKeyRange.only(query.userId);
				} else if (query.hasProp) {
					source = store.index(query.hasProp);
				} else if (query.from !== undefined || query.to !== undefined) {
					source = store.index("date");
					range = IDBKeyRange.bound(query.from ?? -Infinity, query.to ?? Infinity);
				} else if (query.types?.length === 1) {
					source = store.index("type");
					range = IDBKeyRange.only(query.types[0]);
				} else if (query.limit !== undefined) {
					source = store.index("date");
				}

				if (query.limit === undefined) {
					const request = source.getAll(range);
					request.onsuccess = () => {
						const list = request.result as TwitchatDataTypes.ChatMessageTypes[];
						resolve(list.filter((m) => isMessageMatchingQuery(m, query)));
					};
					request.onerror = () => onError(request.error);
					return;
				}

				//Read from most recent to oldest until limit is reached.
				//The "hasProp" indexes are sorted by the prop's value, all their
				//entries have to be read to find the most recent ones
				const limit = query.hasProp && source !== store ? Infinity : query.limit;
				const result: TwitchatDataTypes.ChatMessageTypes[] = [];
				const request = source.openCursor(range, "prev");
				request.onsuccess = () => {
					const cursor = request.result;
					if (!cursor || result.length >= limit || query.signal?.aborted) {
						resolve(result);
						return;
					}
					const message = cursor.value as TwitchatDataTypes.ChatMessageTypes;
					if (isMessageMatchingQuery(message, query)) result.push(message);
					if (result.length >= limit) resolve(result);
					else cursor.continue();
				};
				request.onerror = () => onError(request.error);
			} catch (error) {
				//Thrown if an index is missing or if connection is closing
				onError(error);
			}
		});
	}

	/**
	 * Add a chat message to the DB
	 *
	 * @param message
	 */
	public async addMessage(message: TwitchatDataTypes.ChatMessageTypes): Promise<void> {
		//Upgrading the DB can take a few seconds, don't lose messages received meanwhile
		if ((!this._db || !this._ready) && this._pendingConnection) await this._pendingConnection;
		if (!this._db || !this._ready) return Promise.reject("Database not ready");
		message = toRaw(message);
		const sParams = StoreProxy.params;

		//Don't save messages from remote channels unless requested
		if (sParams.features.saveHistoryOthers.value !== true) {
			const sAuth = StoreProxy.auth;
			const sourceChanId = message.twitchSharedChatSourceId || message.channel_id;
			const isFromRemoteChan =
				sourceChanId != sAuth.twitch.user.id &&
				sourceChanId != sAuth.youtube?.user.id &&
				sourceChanId != sAuth.bluesky?.user.id;
			if (isFromRemoteChan) return Promise.resolve();
		}

		const ignoreList: TwitchatDataTypes.TwitchatMessageStringType[] = [
			TwitchatDataTypes.TwitchatMessageType.JOIN,
			TwitchatDataTypes.TwitchatMessageType.LEAVE,
			TwitchatDataTypes.TwitchatMessageType.CONNECT,
			TwitchatDataTypes.TwitchatMessageType.DISCONNECT,
			TwitchatDataTypes.TwitchatMessageType.TWITCHAT_AD,
			TwitchatDataTypes.TwitchatMessageType.SCOPE_REQUEST,
			TwitchatDataTypes.TwitchatMessageType.ROOM_SETTINGS,
			TwitchatDataTypes.TwitchatMessageType.HISTORY_SPLITTER,
		];
		//Do not save above message types. They're useless to recover
		if (ignoreList.includes(message.type)) return;
		if (
			message.type == TwitchatDataTypes.TwitchatMessageType.NOTICE &&
			message.noticeId == "devMode"
		)
			return;

		return new Promise((resolve, reject) => {
			const { data, json } = this.removeCircularReferences(message);

			//Dirty way to check if a user is pending for login or display name
			//to be loaded. Wait an arbitrary duration to give it some time to
			//load and update the message on the database.
			//Far from ideal and clean solution i know...
			//This "fixes" issues when receiving a user event but this user's
			//profile have not been loaded/filled yet. The message is directly
			//saved on the DB but as the user info are not yet loaded we end up
			//with "...loading..." as usernames stored on DB.
			//These temporary usernames then show up on the history after
			//reloading twitchat.
			//For example this happens when receiving a whisper from someone who's profile
			//has not been loaded before.
			if (json.indexOf(StoreProxy.users.tmpDisplayName) > -1) {
				window.setTimeout(() => {
					this.updateMessage(message);
				}, 5000);
			}

			const transaction = this._db.transaction(Database.MESSAGES_TABLE, "readwrite");
			const query = transaction.objectStore(Database.MESSAGES_TABLE).add(data);
			query.addEventListener("success", (event) => {
				clearTimeout(this._cleanTimeout);
				this._cleanTimeout = window.setTimeout(() => {
					if ((event.target as IDBRequest).result > this._maxMessageRecords) {
						this.limitMessageCount();
					}
				}, 1000);
				resolve();
			});
			query.addEventListener("error", (event) => {
				// we may get this if trying to save a message with an already existing ID
				// This can happen if user has twitchat in 2 tabs, both writting to DB
				if (query.error?.name == "ConstraintError") {
					// stop there, ignore the error
					event.preventDefault();
					event.stopPropagation();
					resolve();
					return;
				}
				console.error("Add message error");
				console.log(message);
				console.error(event);
				reject("[Database] Add message error");
			});
			transaction.addEventListener("abort", () => {
				if (transaction.error?.name == "QuotaExceededError" && !this._quotaWarned) {
					this._quotaWarned = true;
					toast("[IndexedDB] Storage quota reached, cannot save new message in history", {
						type: "error",
						autoClose: false,
					});
					this.limitMessageCount();
				}
				resolve();
			});
		});
	}

	/**
	 * Updates a message on the DB.
	 *
	 * Writes are debounced per message ID and only keep latest update.
	 * @param message
	 */
	public async updateMessage(message: TwitchatDataTypes.ChatMessageTypes): Promise<void> {
		if (!this._db || !this._ready) return Promise.resolve();

		return new Promise((resolve, _reject) => {
			const id = message.id;
			const pending = this._pendingUpdates.get(id);
			if (pending) {
				pending.message = message;
				pending.resolvers.push(resolve);
				// Just a fail safe in case a message gets constantly update to at least
				// write it a few seconds after the first write attempt
				if (Date.now() - pending.firstRequestDate >= this._updateMaxDelay) {
					this.flushMessageUpdate(id);
					return;
				}
				clearTimeout(pending.timeout);
				pending.timeout = window.setTimeout(
					() => this.flushMessageUpdate(id),
					this._updateDebounceDelay,
				);
				return;
			}
			this._pendingUpdates.set(id, {
				message,
				resolvers: [resolve],
				firstRequestDate: Date.now(),
				timeout: window.setTimeout(
					() => this.flushMessageUpdate(id),
					this._updateDebounceDelay,
				),
			});
		});
	}

	/**
	 * Force write of any pending updates
	 */
	public flushMessageUpdates(): void {
		for (const id of this._pendingUpdates.keys()) {
			this.flushMessageUpdate(id);
		}
	}

	/**
	 * Deletes a message from the DB
	 * @param message
	 */
	public async deleteMessage(message: TwitchatDataTypes.ChatMessageTypes): Promise<void> {
		if (!this._db || !this._ready) return Promise.resolve();

		// ignore any pending update about this message
		const pending = this._pendingUpdates.get(message.id);
		if (pending) {
			this._pendingUpdates.delete(message.id);
			clearTimeout(pending.timeout);
			pending.resolvers.forEach((resolve) => resolve());
		}

		return new Promise((resolve, _reject) => {
			this._db
				.transaction(Database.MESSAGES_TABLE, "readwrite")
				.objectStore(Database.MESSAGES_TABLE)
				.index("id")
				.openCursor(IDBKeyRange.only(message.id))
				.addEventListener("success", (event) => {
					const pointer = (event.target as IDBRequest).result;
					if (pointer) {
						pointer.delete().addEventListener("success", () => {
							resolve();
						});
					} else {
						resolve();
					}
				});
		});
	}

	/**
	 * Clears messages database content
	 */
	public async clearMessages(): Promise<void> {
		if (!this._db || !this._ready) return Promise.resolve();

		return new Promise((resolve, _reject) => {
			this._db
				.transaction(Database.MESSAGES_TABLE, "readwrite")
				.objectStore(Database.MESSAGES_TABLE)
				.clear()
				.addEventListener("success", async (_event) => {
					console.log("[IndexedDB] message history cleared");
					resolve();
				});
		});
	}

	/**
	 * Clears groq database content
	 */
	public async clearGroqHistory(): Promise<void> {
		if (!this._db || !this._ready) return Promise.resolve();

		return new Promise((resolve, _reject) => {
			this._db
				.transaction(Database.GROQ_HISTORY_TABLE, "readwrite")
				.objectStore(Database.GROQ_HISTORY_TABLE)
				.clear()
				.addEventListener("success", async (_event) => {
					console.log("[IndexedDB] groq history cleared");
					resolve();
				});
		});
	}

	/**
	 * Get all Groq history items
	 */
	public async getGroqHistoryList(): Promise<TwitchatDataTypes.GroqHistoryItem[]> {
		if (!this._db || !this._ready) return [];
		return new Promise((resolve, _reject) => {
			const query = this._db
				.transaction(Database.GROQ_HISTORY_TABLE, "readonly")
				.objectStore(Database.GROQ_HISTORY_TABLE)
				.getAll();
			query.addEventListener("success", (event) => {
				const result =
					((event.target as IDBRequest).result as TwitchatDataTypes.GroqHistoryItem[]) ||
					[];
				resolve(result);
			});
			query.addEventListener("error", (event) => {
				console.error("Get Groq history list error");
				console.error(event);
				resolve([]);
			});
		});
	}

	/**
	 * Add a Grod history item to DB
	 *
	 * @param message
	 */
	public async addGroqHistory(data: TwitchatDataTypes.GroqHistoryItem): Promise<void> {
		if (!this._db || !this._ready) return Promise.reject("Database not ready");
		data = toRaw(data);

		return new Promise((resolve, reject) => {
			const transaction = this._db.transaction(Database.GROQ_HISTORY_TABLE, "readwrite");
			const query = transaction.objectStore(Database.GROQ_HISTORY_TABLE).add(data);
			query.addEventListener("success", (event) => {
				clearTimeout(this._cleanTimeout);
				this._cleanTimeout = window.setTimeout(() => {
					if ((event.target as IDBRequest).result > this._maxMessageRecords) {
						this.limitGroqCount();
					}
				}, 1000);
				resolve();
			});
			query.addEventListener("error", (event) => {
				console.error("Add groq history error");
				console.error(event);
				reject("[Database] Add groq history error");
			});
			transaction.addEventListener("abort", () => {
				if (transaction.error?.name == "QuotaExceededError" && !this._quotaWarned) {
					this._quotaWarned = true;
					toast("[IndexedDB] Storage quota reached, cannot save Groq answer to history", {
						type: "error",
						autoClose: false,
					});
					this.limitGroqCount();
				}
				resolve();
			});
		});
	}

	/**
	 * Updates a Groq history item
	 * @param entry
	 */
	public async updateGroqHistory(entry: TwitchatDataTypes.GroqHistoryItem): Promise<void> {
		if (!this._db || !this._ready) return Promise.resolve();
		return new Promise((resolve, _reject) => {
			this._db
				.transaction(Database.GROQ_HISTORY_TABLE, "readwrite")
				.objectStore(Database.GROQ_HISTORY_TABLE)
				.index("id")
				.openCursor(IDBKeyRange.only(entry.id))
				.addEventListener("success", (event) => {
					const pointer = (event.target as IDBRequest).result;
					if (pointer) {
						pointer
							.update(JSON.parse(JSON.stringify(entry)))
							.addEventListener("success", () => {
								resolve();
							});
					} else {
						resolve();
					}
				});
		});
	}

	/**
	 * Deletes a Groq history item from DB
	 * @param message
	 */
	public async deleteGroqHistory(id: string): Promise<void> {
		if (!this._db || !this._ready) return Promise.resolve();

		return new Promise((resolve, _reject) => {
			this._db
				.transaction(Database.GROQ_HISTORY_TABLE, "readwrite")
				.objectStore(Database.GROQ_HISTORY_TABLE)
				.index("id")
				.openCursor(IDBKeyRange.only(id))
				.addEventListener("success", (event) => {
					const pointer = (event.target as IDBRequest).result;
					if (pointer) {
						pointer.delete().addEventListener("success", () => {
							resolve();
						});
					} else {
						resolve();
					}
				});
		});
	}

	/**
	 * Get the number of emoji shortcode records in the DB
	 */
	public async getEmojiShortcodesCount(): Promise<number> {
		if (!this._db || !this._ready) return 0;
		return new Promise((resolve) => {
			const query = this._db
				.transaction(Database.EMOJI_SHORTCODES_TABLE, "readonly")
				.objectStore(Database.EMOJI_SHORTCODES_TABLE)
				.count();
			query.addEventListener("success", (event) => {
				resolve((event.target as IDBRequest).result as number);
			});
			query.addEventListener("error", () => {
				resolve(0);
			});
		});
	}

	/**
	 * Populate emoji shortcodes table with entries
	 */
	public async populateEmojiShortcodes(entries: EmojiShortcodeEntry[]): Promise<void> {
		if (!this._db || !this._ready) return;
		return new Promise((resolve, reject) => {
			const tx = this._db.transaction(Database.EMOJI_SHORTCODES_TABLE, "readwrite");
			const store = tx.objectStore(Database.EMOJI_SHORTCODES_TABLE);
			for (const entry of entries) {
				store.add(entry);
			}
			tx.addEventListener("complete", () => resolve());
			tx.addEventListener("error", () => reject("Failed to populate emoji shortcodes"));
		});
	}

	/**
	 * Loads emoji shortcodes from the static JSON file into IndexedDB.
	 * Skips if data is already populated.
	 */
	public async loadEmojiShortcodes(): Promise<void> {
		const count = await this.getEmojiShortcodesCount();
		if (count > 0) {
			const existing = await this.getAllEmojiShortcodes(1);
			if (existing.length > 0 && existing[0]?.codepoint) return;
			await this.clearEmojiShortcodes();
		}

		const result = await fetch("/emoji_shortcodes.json");
		const json = (await result.json()) as Record<string, string | string[]>;

		const entries: EmojiShortcodeEntry[] = [];
		for (const [codepoint, shortcodes] of Object.entries(json)) {
			const emoji = codepoint
				.split("-")
				.map((cp) => String.fromCodePoint(parseInt(cp, 16)))
				.join("");
			const normalizedCodepoint = codepoint.toLowerCase();
			if (typeof shortcodes === "string") {
				entries.push({ shortcode: shortcodes, emoji, codepoint: normalizedCodepoint });
			} else if (Array.isArray(shortcodes)) {
				for (const sc of shortcodes) {
					entries.push({ shortcode: sc, emoji, codepoint: normalizedCodepoint });
				}
			}
		}

		await this.populateEmojiShortcodes(entries);
	}

	/**
	 * Get all emoji shortcodes from the DB
	 */
	public async getAllEmojiShortcodes(limit = 0): Promise<EmojiShortcodeEntry[]> {
		if (!this._db || !this._ready) return [];
		return new Promise((resolve) => {
			const store = this._db
				.transaction(Database.EMOJI_SHORTCODES_TABLE, "readonly")
				.objectStore(Database.EMOJI_SHORTCODES_TABLE);
			const query = limit > 0 ? store.getAll(undefined, limit) : store.getAll();
			query.addEventListener("success", (event) => {
				resolve(((event.target as IDBRequest).result as EmojiShortcodeEntry[]) || []);
			});
			query.addEventListener("error", () => {
				resolve([]);
			});
		});
	}

	/**
	 * Search emoji shortcodes by query (contains match).
	 * Returns prefix matches first, then contains matches.
	 */
	public async searchEmojiShortcodes(
		query: string,
		limit: number = 50,
	): Promise<EmojiShortcodeEntry[]> {
		if (!this._db || !this._ready) return [];
		return new Promise((resolve) => {
			let exactResult: EmojiShortcodeEntry | null = null;
			const prefixResults: EmojiShortcodeEntry[] = [];
			const containsResults: EmojiShortcodeEntry[] = [];
			const store = this._db
				.transaction(Database.EMOJI_SHORTCODES_TABLE, "readonly")
				.objectStore(Database.EMOJI_SHORTCODES_TABLE);
			const request = store.openCursor();
			request.addEventListener("success", (event) => {
				const cursor = (event.target as IDBRequest).result;
				if (cursor) {
					const value = cursor.value as EmojiShortcodeEntry;
					if (value.shortcode === query) {
						exactResult = value;
					} else if (value.shortcode.startsWith(query)) {
						prefixResults.push(value);
					} else if (value.shortcode.indexOf(query) > -1) {
						containsResults.push(value);
					}
					cursor.continue();
				} else {
					const results: { shortcode: string; emoji: string }[] = [];
					if (exactResult) results.push(exactResult);
					results.push(...prefixResults, ...containsResults);
					resolve(results.slice(0, limit));
				}
			});
			request.addEventListener("error", () => {
				resolve([]);
			});
		});
	}

	public async clearEmojiShortcodes(): Promise<void> {
		if (!this._db || !this._ready) return Promise.resolve();

		return new Promise((resolve, _reject) => {
			this._db
				.transaction(Database.EMOJI_SHORTCODES_TABLE, "readwrite")
				.objectStore(Database.EMOJI_SHORTCODES_TABLE)
				.clear()
				.addEventListener("success", async (_event) => {
					resolve();
				});
		});
	}

	/*******************
	 * PRIVATE METHODS *
	 *******************/
	/**
	 * Listen for connection events
	 */
	private bindConnectionHandlers(db: IDBDatabase): void {
		db.onerror = (e) => {
			const target = e.target as IDBRequest | IDBTransaction | null;
			console.log("[DB] error event", target?.error, e);
		};
		db.onabort = (e) => {
			const target = e.target as IDBTransaction | null;
			console.log("[DB] abort event", target?.error, e);
		};
		db.onclose = (e) => {
			console.log("[DB] close event", e);
			if (db !== this._db) return;
			this._ready = false;
			if (this._reconnectAttempts >= this._maxReconnectAttempts) return;
			this._reconnectAttempts++;
			window.setTimeout(() => void this.connect(), this._reconnectAttempts * 1000);
		};
		// might be called if another tab updated the DB
		db.onversionchange = (e) => {
			console.log("[DB] DB upgrade requested by another tab, closing connection", e);
			this._ready = false;
			db.close();
		};
	}

	private limitMessageCount(): void {
		this._db
			.transaction(Database.MESSAGES_TABLE, "readwrite")
			.objectStore(Database.MESSAGES_TABLE)
			.count()
			.addEventListener("success", async (event) => {
				const entry = event.target as IDBRequest;
				const deleteCount = (entry.result as number) - this._maxMessageRecords;
				if (deleteCount > 0) {
					for (let i = 0; i < deleteCount; i++) {
						const store = this._db
							.transaction(Database.MESSAGES_TABLE, "readwrite")
							.objectStore(Database.MESSAGES_TABLE);
						store.openKeyCursor().addEventListener("success", (event) => {
							const pointer = event.target as IDBRequest | null;
							if (pointer) {
								store.delete(pointer.result.key);
								this._quotaWarned = false;
							}
						});
					}
				}
			});
	}

	private limitGroqCount(): void {
		this._db
			.transaction(Database.GROQ_HISTORY_TABLE, "readwrite")
			.objectStore(Database.GROQ_HISTORY_TABLE)
			.count()
			.addEventListener("success", async (event) => {
				const entry = event.target as IDBRequest;
				const deleteCount = (entry.result as number) - this._maxGroqRecords;
				if (deleteCount > 0) {
					for (let i = 0; i < deleteCount; i++) {
						const store = this._db
							.transaction(Database.GROQ_HISTORY_TABLE, "readwrite")
							.objectStore(Database.GROQ_HISTORY_TABLE);
						store.openKeyCursor().addEventListener("success", (event) => {
							const pointer = event.target as IDBRequest | null;
							if (pointer) {
								store.delete(pointer.result.key);
								this._quotaWarned = false;
							}
						});
					}
				}
			});
	}

	/**
	 * Execute a pending save
	 */
	private flushMessageUpdate(messageId: string): void {
		const pending = this._pendingUpdates.get(messageId);
		if (!pending) return;
		this._pendingUpdates.delete(messageId);
		clearTimeout(pending.timeout);

		const done = () => pending.resolvers.forEach((resolve) => resolve());

		if (!this._db || !this._ready) {
			done();
			return;
		}

		this._db
			.transaction(Database.MESSAGES_TABLE, "readwrite")
			.objectStore(Database.MESSAGES_TABLE)
			.index("id")
			.openCursor(IDBKeyRange.only(messageId))
			.addEventListener("success", (event) => {
				const pointer = (event.target as IDBRequest).result;
				if (pointer) {
					const { data } = this.removeCircularReferences(pending.message);
					pointer.update(data).addEventListener("success", () => {
						done();
					});
				} else {
					//Message no longer on the DB (deleted meanwhile), nothing to update
					done();
				}
			});
	}

	/**
	 * Remove some props known for being potential source of circular references
	 * @param message
	 */
	private removeCircularReferences<T extends TwitchatDataTypes.ChatMessageTypes>(
		message: T,
	): { data: T; json: string } {
		type KeysOfUnion<T> = T extends T ? keyof T : never;
		type keys = KeysOfUnion<TwitchatDataTypes.ChatMessageTypes>;

		message = toRaw(message);

		let rootMessage =
			message.type === TwitchatDataTypes.TwitchatMessageType.MESSAGE ? message : undefined;

		if (!rootMessage) {
			// Find the first instance of message type that is "MESSAGE" in message object and its sub-properties
			// This won't work properly if multiple props referrence message instances at the root level, only
			// the first found will be considered the root message
			const visited = new WeakSet<object>();
			const findMessageType = (obj: any): T | undefined => {
				if (obj && typeof obj === "object") {
					// Don't walk the same object twice. Also protects against
					// circular references which would blow the stack up here
					if (visited.has(obj)) return undefined;
					visited.add(obj);
					// Check if current object has type property with MESSAGE value
					if (obj.type === TwitchatDataTypes.TwitchatMessageType.MESSAGE) {
						return obj;
					}
					// this skips user instances that cannot hold a messge instance.
					// save quite a bunch of loops on messages referencing lots of users (e.g. subgifts)
					if ("channelInfo" in obj) return undefined;
					// Recursively check all properties
					for (const key in obj) {
						const result = findMessageType(obj[key]);
						if (result) return result;
					}
				}
				return undefined;
			};

			rootMessage = findMessageType(message);
		}

		let json = "";
		try {
			json = JSON.stringify(message, function (key, value) {
				// Cleanup circular references induced by chat message referencing
				// each other circularly through answers/answersTo/directlyAnswersTo props
				// But only do this for messages that are not the root message itself
				if (this === rootMessage) return value;

				const typedKey = key as keys;
				if (typedKey == "answers") return [];
				if (typedKey == "answersTo") return undefined;
				if (typedKey == "directlyAnswersTo") return undefined;

				return value;
			});
		} catch (error) {
			const log =
				"Failed stringifying message for DB storage for message type " + message.type;
			console.error(log, error);
			Sentry.captureException(log);
		}
		const clone = JSON.parse(json);

		return { data: clone, json };
	}

	private createMessageTable(transaction: IDBTransaction): void {
		const tableList = this._db.objectStoreNames;
		// Create MESSAGES_TABLE if it doesn't exist
		if (!tableList.contains(Database.MESSAGES_TABLE)) {
			this._messageStore = this._db.createObjectStore(Database.MESSAGES_TABLE, {
				autoIncrement: true,
			});
			this._messageStore.createIndex("id", "id", { unique: true });
			this._messageStore.transaction.oncomplete = (event) => {
				console.log("MESSAGES_TABLE created", event);
			};
			this._messageStore.transaction.onerror = (event) => {
				const version = this._db.version;
				Sentry.captureException(event);
				Sentry.captureMessage("Message table creation error. DB version: " + version);
			};
			this._messageStore.transaction.onabort = (event) => {
				const version = this._db.version;
				Sentry.captureException(event);
				Sentry.captureMessage("Message table creation aborted. DB version: " + version);
			};
		}

		// Create missing indexes, existing messages are automatically indexed
		const store = transaction.objectStore(Database.MESSAGES_TABLE);
		for (const [name, keyPath] of Object.entries(MESSAGE_INDEXES)) {
			if (!store.indexNames.contains(name)) store.createIndex(name, keyPath);
		}
	}

	private createEmojiShortcodesTable(): void {
		const tableList = this._db.objectStoreNames;
		if (!tableList.contains(Database.EMOJI_SHORTCODES_TABLE)) {
			const store = this._db.createObjectStore(Database.EMOJI_SHORTCODES_TABLE, {
				autoIncrement: true,
			});
			store.createIndex("shortcode", "shortcode", { unique: true });
			store.transaction.oncomplete = (event) => {
				console.log("EMOJI_SHORTCODES_TABLE created", event);
			};
			store.transaction.onerror = (event) => {
				const version = this._db.version;
				Sentry.captureException(event);
				Sentry.captureMessage(
					"Emoji shortcodes table creation error. DB version: " + version,
				);
			};
			store.transaction.onabort = (event) => {
				const version = this._db.version;
				Sentry.captureException(event);
				Sentry.captureMessage(
					"Emoji shortcodes table creation aborted. DB version: " + version,
				);
			};
		}
	}

	private createGroqTable(): void {
		const tableList = this._db.objectStoreNames;
		// Create GROQ_HISTORY_TABLE if it doesn't exist
		if (!tableList.contains(Database.GROQ_HISTORY_TABLE)) {
			this._groqStore = this._db.createObjectStore(Database.GROQ_HISTORY_TABLE, {
				autoIncrement: true,
			});
			this._groqStore.createIndex("id", "id", { unique: true });
			this._groqStore.transaction.oncomplete = (event) => {
				console.log("GROQ_HISTORY_TABLE created", event);
			};
			this._groqStore.transaction.onerror = (event) => {
				const version = this._db.version;
				Sentry.captureException(event);
				Sentry.captureMessage("Groq table creation error. DB version: " + version);
			};
			this._groqStore.transaction.onabort = (event) => {
				const version = this._db.version;
				Sentry.captureException(event);
				Sentry.captureMessage("Groq table creation aborted. DB version: " + version);
			};
		}
	}
}

interface PendingMessageUpdate {
	message: TwitchatDataTypes.ChatMessageTypes;
	resolvers: (() => void)[];
	/** Date of the first update request of the current debounce window */
	firstRequestDate: number;
	timeout: number;
}
