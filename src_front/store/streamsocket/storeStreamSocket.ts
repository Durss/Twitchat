import type { AutocompletableString } from "@/typeUtils";
import { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import type { StoreActions, StoreGetters } from "@/types/pinia-helpers";
import Utils from "@/utils/Utils";
import { acceptHMRUpdate, defineStore } from "pinia";
import DataStore from "../DataStore";
import type { IStreamSocketActions, IStreamSocketGetters, IStreamSocketState } from "../StoreProxy";
import StoreProxy from "../StoreProxy";
import { toast } from "@/utils/toast/toast";

let socket: WebSocket | undefined = undefined;
let reconnectTimeout: number = -1;
let reconnectAttempts: number = 0;
let autoReconnect: boolean = false;
const pendingRequests = new Map<string, (success: boolean) => void>();

export const storeStreamSocket = defineStore("streamSocket", {
	state: (): IStreamSocketState => ({
		connected: false,
		invalidSecret: false,
		connecting: false,
		socketSecret: "",
	}),

	getters: {} satisfies StoreGetters<IStreamSocketGetters, IStreamSocketState>,

	actions: {
		populateData(): void {
			const data = DataStore.get(DataStore.STREAM_SOCKET_SECRET);
			if (data) {
				// const json = JSON.parse(data) as StreamSocketStoreData;
				this.socketSecret = data;
				if (this.socketSecret) {
					void this.connect(this.socketSecret).then((success) => {
						if (!success) {
							toast(
								"[StreamSocket] " +
									StoreProxy.i18n.t("error.streamSocket_connect_failed"),
								{ type: "error" },
							);
						}
					});
				}
			}
		},

		async connect(secret: string, isReconnect: boolean = false): Promise<boolean> {
			if (isReconnect && secret != this.socketSecret) return Promise.resolve(false);

			this.disconnect();

			this.connecting = true;
			this.invalidSecret = false;

			if (!isReconnect) {
				this.socketSecret = secret;
				this.saveData();
			}

			autoReconnect = true;

			return new Promise<boolean>((resolve, _reject) => {
				const chanId = StoreProxy.auth.twitch.user.id;
				socket = new WebSocket(
					`wss://streamsocket.kadokta.com/api/v1/streamer/twitchat/channel/${chanId}`,
				);
				socket.onopen = (_event) => {
					resolve(true);
					socket!.send(
						JSON.stringify({
							type: "request_secret_check",
							data: {
								secret: this.socketSecret,
							},
						}),
					);
					this.saveData();
				};

				socket.onclose = (_event) => {
					cancelPendingRequests();
					if (!autoReconnect) return;

					this.connected = false;
					this.connecting = false;
					clearTimeout(reconnectTimeout);
					reconnectAttempts++;
					reconnectTimeout = window.setTimeout(() => {
						socket = undefined;
						void this.connect(this.socketSecret, true);
					}, 500 * reconnectAttempts);
				};

				socket.onerror = (_error) => {
					resolve(false);
					this.connected = false;
					this.connecting = false;
					if (!autoReconnect) return;
					reconnectAttempts++;
					clearTimeout(reconnectTimeout);
					reconnectTimeout = window.setTimeout(() => {
						socket = undefined;
						void this.connect(this.socketSecret, true);
					}, 500 * reconnectAttempts);
				};

				socket.onmessage = (event) => {
					const json = JSON.parse(event.data) as StreamSocketIncomingMessage;
					switch (json.type) {
						case "request_connection_check": {
							socket!.send(
								JSON.stringify({
									type: "response_connection_check",
									data: {
										secret: this.socketSecret,
										active: true,
									},
								}),
							);
							break;
						}

						case "notification_error": {
							if (json.data.error_name === "invalid_secret") {
								this.disconnect();
								this.invalidSecret = true;
							}
							break;
						}

						case "notification_event": {
							const channel_id = StoreProxy.auth.twitch.user.id;
							const message: TwitchatDataTypes.MessageStreamSocketActionData = {
								id: Utils.getUUID(),
								date: Date.now(),
								channel_id,
								platform: "twitch",
								type: TwitchatDataTypes.TwitchatMessageType.STREAMSOCKET_ACTION,
								actionId: json.data.event_id,
								actionName: json.data.event_display_name,
								points: json.data.used_points ?? 0,
								inputs: (json.data.inputs ?? []).map((input) => ({
									id: input.id || undefined,
									type: input.value_type,
									value: input.value?.toString() ?? "",
								})),
								user: json.data.user_id
									? StoreProxy.users.getUserFrom(
											"twitch",
											channel_id,
											json.data.user_id,
											undefined,
											json.data.user_display_name,
										)
									: StoreProxy.auth.twitch.user,
							};
							void StoreProxy.chat.addMessage(message);
							break;
						}

						case "notification_config_update": {
							break;
						}

						case "response_secret_check": {
							this.connected = json.data.valid === true;
							if (!this.connected) {
								this.disconnect();
								this.invalidSecret = true;
							} else {
								reconnectAttempts = 0;
							}
							this.connecting = false;
							break;
						}

						case "response_points_change": {
							if (!json.message_id) break;
							pendingRequests.get(json.message_id)?.(json.data.success === true);
							break;
						}
					}
				};
			});
		},

		async changePoints(userIds: string[], points: number, message?: string): Promise<boolean> {
			if (!this.connected || socket?.readyState !== WebSocket.OPEN) return false;

			const message_id = Utils.getUUID();
			return new Promise<boolean>((resolve) => {
				const complete = (success: boolean) => {
					clearTimeout(timeout);
					pendingRequests.delete(message_id);
					resolve(success);
				};
				// if query fails, error sent by the server can't be linked to its request ID
				// consider it failed after 5s with no answer
				const timeout = window.setTimeout(() => complete(false), 5000);
				pendingRequests.set(message_id, complete);

				socket!.send(
					JSON.stringify({
						type: "request_points_change",
						data: {
							user_ids: userIds,
							points_change: points,
							message: message ? message.substring(0, 128) : undefined,
						},
						message_id,
					}),
				);
			});
		},

		disconnect(clearStore: boolean = false): void {
			autoReconnect = false;
			cancelPendingRequests();
			if (socket) {
				socket.onopen = () => {};
				socket.onclose = () => {};
				socket.onerror = () => {};
				socket.onmessage = () => {};
				socket.close();
			}
			this.connected = false;
			this.connecting = false;
			this.invalidSecret = false;
			if (clearStore) {
				this.socketSecret = "";
				this.saveData();
			}
			clearTimeout(reconnectTimeout);
		},

		saveData(): void {
			// const data:StreamSocketStoreData = {
			// }
			DataStore.set(DataStore.STREAM_SOCKET_SECRET, this.socketSecret);
		},
	} satisfies StoreActions<
		"streamSocket",
		IStreamSocketState,
		IStreamSocketGetters,
		IStreamSocketActions
	>,
});

/**
 * Flags all the requests waiting for an answer as failed
 */
function cancelPendingRequests(): void {
	for (const complete of pendingRequests.values()) complete(false);
}

if (import.meta.hot) {
	import.meta.hot.accept(acceptHMRUpdate(storeStreamSocket, import.meta.hot));
}

// export interface StreamSocketStoreData {

// }

export type StreamSocketIncomingMessage =
	| ConnectionCheck
	| ActionUsed
	| ActionUpdate
	| EventError
	| RequestCheckAnswer
	| PointsChangeAnswer;

interface ConnectionCheck {
	type: "request_connection_check";
}

interface ActionUsed {
	type: "notification_event";
	data: {
		event_id: string;
		event_display_name: string;
		used_points?: number;
		user_id?: string;
		user_display_name?: string;
		/**
		 * Custom fields user can fill on extension
		 */
		inputs?: {
			id?: string;
			value_type: "string" | "color" | "number" | "boolean";
			value?: string | number | boolean | null;
		}[];
	};
}

interface EventError {
	type: "notification_error";
	data: {
		error_name: "invalid_secret" | AutocompletableString;
		error_message: string;
	};
}

interface RequestCheckAnswer {
	type: "response_secret_check";
	data: {
		valid: boolean;
	};
}

interface PointsChangeAnswer {
	type: "response_points_change";
	data: {
		success: boolean;
	};
	message_id?: string;
}

interface ActionUpdate {
	type: "notification_config_update";
}
