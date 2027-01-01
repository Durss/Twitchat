import type { StoreActions, StoreGetters } from "@/types/pinia-helpers";
import HeatEvent from "@/events/HeatEvent";
import type { HeatArea, HeatScreen } from "@/types/HeatDataTypes";
import { type TriggerActionChatData, type TriggerData } from "@/types/TriggerActionDataTypes";
import { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import type { LogHeat } from "@/utils/Logger";
import Logger from "@/utils/Logger";
import OBSWebsocket from "@/utils/OBSWebsocket";
import PublicAPI from "@/utils/PublicAPI";
import Utils from "@/utils/Utils";
import SpotifyHelper from "@/utils/music/SpotifyHelper";
import TriggerActionHandler from "@/utils/triggers/TriggerActionHandler";
import { acceptHMRUpdate, defineStore } from "pinia";
import type { JsonObject } from "type-fest";
import DataStore from "../DataStore";
import type { IHeatActions, IHeatGetters, IHeatState } from "../StoreProxy";
import StoreProxy from "../StoreProxy";
import Config from "@/utils/Config";
import ApiHelper from "@/utils/ApiHelper";
import SSEHelper from "@/utils/SSEHelper";
import HeatSocket from "@/utils/twitch/HeatSocket";
import { TriggerTypes } from "@/types/TriggerTypes";

let activeAreaDiff = "";
let invalidateTimeout = -1;
const areaCooldowns = new Map<`${string}_${string}`, number>();

/**
 * Apply area cooldown if any.
 * @returns true if user is on cooldown
 */
function isCooledDown(area: HeatArea, userId: string): boolean {
	// Cooldown is a premium-only option
	if (!StoreProxy.auth.isPremium) return false;
	if (!area.cooldown_s) return false;

	const now = Date.now();
	const key: `${string}_${string}` = `${area.id}_${userId}`;
	const expiresAt = areaCooldowns.get(key);
	if (expiresAt !== undefined && now < expiresAt) return true;

	// cleanup expired cooldowns
	if (areaCooldowns.size > 1000) {
		for (const [k, expiry] of areaCooldowns) {
			if (expiry <= now) areaCooldowns.delete(k);
		}
	}

	areaCooldowns.set(key, now + area.cooldown_s * 1000);
	return false;
}

export const storeHeat = defineStore("heat", {
	state: (): IHeatState => ({
		screenList: [],
		distortionList: [],
	}),

	getters: {
		enabled: function (): boolean {
			return (
				StoreProxy.extension.enabledExtensions.findIndex(
					(v) => v.id == Config.instance.HEAT_EXTENSION_ID,
				) > -1
			);
		},
	} satisfies StoreGetters<IHeatGetters, IHeatState>,

	actions: {
		populateData(): void {
			//Init heat screens
			const heatScreensParams = DataStore.get(DataStore.HEAT_SCREENS);
			if (heatScreensParams) {
				Utils.mergeRemoteObject(
					JSON.parse(heatScreensParams),
					this.screenList as unknown as JsonObject,
				);
			}

			//Init heat distortions
			const heatDistortionParams = DataStore.get(DataStore.OVERLAY_DISTORTIONS);
			if (heatDistortionParams) {
				this.distortionList = JSON.parse(heatDistortionParams);
			}
			this.updateActiveScreens();

			PublicAPI.instance.addEventListener("SET_CLICKABLE_AREA_STATE", (event) => {
				const area = this.screenList
					.map((v) => v.areas)
					.flat()
					.find((v) => v.id == event.data.id);
				if (area) {
					switch (event.data.state) {
						case true:
							area.enabled = true;
							break;
						case false:
							area.enabled = false;
							break;
						default:
						case "toggle":
							area.enabled = !area.enabled;
					}
					this.updateActiveScreens();
				}
			});

			/**
			 * Called when a user clicks on the stream
			 * Detects for a few twitch overlay being clicked as well as all the custom areas
			 */
			HeatSocket.instance.addEventListener(
				HeatEvent.CLICK,
				async (event: HeatEvent): Promise<void> => {
					void this.handleClickEvent(event);
				},
			);

			SSEHelper.instance.addEventListener("TWITCHEXT_CLICK", (event) => {
				if (!event.data) return;
				void this.handleClickEvent(
					new HeatEvent(
						HeatEvent.CLICK,
						{ x: event.data.px, y: event.data.py },
						event.data.userId,
						event.data.ctrl,
						event.data.alt,
						event.data.shift,
						event.data.areaId,
					),
				);
			});

			//Keys typed by a viewer on the stream's overlay through the
			//"Twitchat Companion" extension. Fire the related trigger.
			SSEHelper.instance.addEventListener("TWITCHEXT_KEYS", (event) => {
				if (!event.data) return;
				void this.handleKeysEvent(event.data.keys, event.data.userId);
			});

			//Global methods that can be called from the heat debug popout
			//@ts-ignore
			window.isHeatCompanionEnabled = (): boolean => StoreProxy.extension.companionEnabled;
			//@ts-ignore
			window.simulateHeatKeys = (keys: string[]): void => {
				void this.handleKeysEvent(keys, StoreProxy.auth.twitch.user.id);
			};
			//@ts-ignore
			window.simulateHeatClick = (
				x: number,
				y: number,
				altKey: boolean,
				ctrlKey: boolean,
				shiftKey: boolean,
			): void => {
				const uid = StoreProxy.auth.twitch.user.id;
				HeatSocket.instance.fireEvent(uid, x, y, altKey, ctrlKey, shiftKey, true);
			};
			//@ts-ignore
			window.clearOBSCache = (): void => {
				OBSWebsocket.instance.clearSourceTransformCache();
			};
		},

		async handleKeysEvent(keys: string[], userId?: string): Promise<void> {
			//Nothing listens for those keys, ignore the event
			const hasTrigger =
				StoreProxy.triggers.triggerList.find(
					(v) => v.type == TriggerTypes.TWITCHAT_COMPANION_KEYS,
				) != undefined;
			if (!hasTrigger) return;

			//Keep only printable characters (single char keys) to build the text
			const text = keys.join("");

			const channelId = StoreProxy.auth.twitch.user.id;
			// Anon user IDs start either with A- (for non logged users) or U- for anons
			const anonymous = /(A|U)/gi.test(userId || "A-");
			let user!: Pick<
				TwitchatDataTypes.TwitchatUser,
				"id" | "login" | "channelInfo" | "anonymous" | "platform"
			>;
			if (!anonymous) {
				//Load user data
				user = await new Promise((resolve) => {
					StoreProxy.users.getUserFrom(
						"twitch",
						channelId,
						userId,
						undefined,
						undefined,
						(user) => {
							resolve(user);
						},
						undefined,
						undefined,
						undefined,
						false,
					);
				});
			} else {
				//Create a fake partial user with only ID set so the trigger's cooldowns
				//can properly be applied later.
				const channelInfo: { [key: string]: TwitchatDataTypes.UserChannelInfo } = {};
				channelInfo[channelId] = {
					badges: [],
					following_date_ms: -1,
					is_banned: false,
					is_broadcaster: false,
					is_following: false,
					is_gifter: false,
					is_moderator: false,
					is_new: false,
					is_raider: false,
					is_subscriber: false,
					is_vip: false,
					online: true,
				};
				user = {
					id: userId || "anon",
					login: "anon",
					channelInfo,
					anonymous: true,
					platform: "twitch",
				};
			}

			const message: TwitchatDataTypes.MessageCompanionKeysData = {
				date: Date.now(),
				id: Utils.getUUID(),
				platform: "twitch",
				type: TwitchatDataTypes.TwitchatMessageType.TWITCHAT_COMPANION_KEYS,
				channel_id: channelId,
				user,
				anonymous,
				keys,
				text,
			};
			TriggerActionHandler.instance.execute(message);
		},

		createScreen(): string {
			const screen: HeatScreen = {
				id: Utils.getUUID(),
				areas: [],
				activeOBSScene: "",
				enabled: true,
			};
			this.screenList.push(screen);

			this.updateActiveScreens();
			return screen.id;
		},

		duplicateScreen(id: string): void {
			let screen = this.screenList.find((v) => v.id == id);
			if (!screen) return;

			screen = JSON.parse(JSON.stringify(screen)) as typeof screen;
			screen.id = Utils.getUUID();
			screen.areas.forEach((area) => (area.id = Utils.getUUID()));

			this.screenList.push(screen!);

			this.updateActiveScreens();
		},

		async deleteScreen(id: string): Promise<void> {
			StoreProxy.main
				.confirm(
					StoreProxy.i18n.t("heat.areas.delete_confirm.title"),
					StoreProxy.i18n.t("heat.areas.delete_confirm.description"),
				)
				.then(() => {
					const index = this.screenList.findIndex((v) => v.id == id);
					if (index == -1) return;
					this.screenList.splice(index, 1);

					this.updateActiveScreens();
				})
				.catch((_) => {});
		},

		updateScreen(data: HeatScreen): void {
			const index = this.screenList.findIndex((v) => v.id == data.id);
			if (index == -1) {
				this.screenList.push(data);
			} else {
				this.screenList[index] = data;
			}

			this.updateActiveScreens();
		},

		async saveScreens(): Promise<void> {
			for (const screen of this.screenList) {
				for (let j = 0; j < screen.areas.length; j++) {
					const a = screen.areas[j]!;
					if (a.points.length == 0) {
						screen.areas.splice(j, 1);
						j--;
					}
				}
			}
			await DataStore.set(DataStore.HEAT_SCREENS, this.screenList);
		},

		updateActiveScreens(): void {
			const obsScene = StoreProxy.common.currentOBSScene;
			this.screenList.forEach((v) => {
				v.active = (!v.activeOBSScene || v.activeOBSScene == obsScene) && v.enabled;
			});
			// Check if active areas changed, if so, invalidate server cache.
			let diff = this.screenList
				.filter((v) => v.active)
				.map((v) => v.areas)
				.flat()
				.filter((v) => v.showAreaOnExtension)
				.map((v) => {
					const points = v.points
						.map((p) => p.x.toFixed(6) + "/" + p.y.toFixed(6))
						.join(";");
					return (
						v.id +
						"|" +
						v.cooldown_s +
						"|" +
						v.enabled +
						"|" +
						(v.title || "") +
						"|" +
						points +
						"|" +
						v.permissions?.all +
						"|" +
						v.permissions?.broadcaster +
						"|" +
						v.permissions?.mods +
						"|" +
						v.permissions?.subs +
						"|" +
						v.permissions?.usersAllowed +
						"|" +
						v.permissions?.usersRefused
					);
				})
				.sort((a, b) => a.localeCompare(b))
				.join();
			diff += this.screenList.map((v) => v.activeOBSScene).join("|");
			if (diff != activeAreaDiff) {
				PublicAPI.instance.broadcastGlobalStates();
				clearTimeout(invalidateTimeout);
			}
			void this.saveScreens().then(() => {
				// We can reach this place multiple times at once.
				// Every DataStore.save() is debounced and queued, and they're all resolved
				// at once which would call this methods multiple times at once.
				// The debounce inside is here to solve that issue.
				if (diff == activeAreaDiff) return;
				activeAreaDiff = diff;
				clearTimeout(invalidateTimeout);
				invalidateTimeout = window.setTimeout(() => {
					void ApiHelper.call("user/heat_areas/cache", "DELETE");
				}, 100);
			});
		},

		async handleClickEvent(event: HeatEvent): Promise<void> {
			//Stop there if coordinates are missing, can't do anything without it
			if (!event.coordinates) return;

			const log: LogHeat = {
				id: Utils.getUUID(),
				date: Date.now(),
				info: "",
				targets: [],
				anonymous: false,
				x: event.coordinates.x,
				y: event.coordinates.y,
				alt: event.alt === true,
				ctrl: event.ctrl === true,
				shift: event.shift === true,
				testMode: event.testMode === true,
			};

			const isTrigger =
				StoreProxy.triggers.triggerList.find((v) => v.type == TriggerTypes.HEAT_CLICK) !=
				undefined;
			const isOverlay =
				StoreProxy.chat.botMessages.heatSpotify.enabled ||
				StoreProxy.chat.botMessages.heatUlule.enabled;
			const isScreen = StoreProxy.heat.screenList.filter(
				(v) => v.enabled && (v.areas || []).length > 0,
			);
			const isDistortion = this.distortionList.filter((v) => v.enabled).length > 0;

			//If nothing requests for heat click events, ignore it
			if (!isTrigger && !isOverlay && !isDistortion && !isScreen) {
				log.info = "Ignoring click because nothing needs it.";
				Logger.instance.log("heat", log);
				return;
			}

			const channelId = StoreProxy.auth.twitch.user.id;
			// Anon user IDs start either with A- (for non logged users) or U- for anons
			const anonymous = /(A|U)/gi.test(event.uid || "A-");
			log.anonymous = anonymous;
			let user!: Pick<
				TwitchatDataTypes.TwitchatUser,
				"id" | "login" | "channelInfo" | "anonymous" | "platform"
			>;
			if (!anonymous) {
				//Load user data
				user = await new Promise((resolve) => {
					StoreProxy.users.getUserFrom(
						"twitch",
						channelId,
						event.uid,
						undefined,
						undefined,
						(user) => {
							resolve(user);
						},
						undefined,
						undefined,
						undefined,
						false,
					);
				});
				log.user = user;
			} else {
				//Create a fake partial user with only ID set so the trigger's cooldowns
				//can properly be applied later.
				const channelInfo: { [key: string]: TwitchatDataTypes.UserChannelInfo } = {};
				channelInfo[channelId] = {
					badges: [],
					following_date_ms: -1,
					is_banned: false,
					is_broadcaster: false,
					is_following: false,
					is_gifter: false,
					is_moderator: false,
					is_new: false,
					is_raider: false,
					is_subscriber: false,
					is_vip: false,
					online: true,
				};
				user = {
					id: event.uid || "anon",
					login: "anon",
					channelInfo,
					anonymous: true,
					platform: "twitch",
				};
			}

			//If user is banned, ignore their click
			if (user.channelInfo![channelId]?.is_banned) {
				log.info =
					'User "' + user.login + '" is banned from your channel. Ingore their click.';
				Logger.instance.log("heat", log);
				return;
			}

			const message: TwitchatDataTypes.MessageHeatClickData = {
				date: Date.now(),
				id: Utils.getUUID(),
				platform: "twitch",
				type: TwitchatDataTypes.TwitchatMessageType.HEAT_CLICK,
				user,
				anonymous,
				channel_id: channelId,
				alt: event.alt === true,
				ctrl: event.ctrl === true,
				shift: event.shift === true,
				coords: {
					x: event.coordinates.x * 100,
					y: event.coordinates.y * 100,
				},
			};
			TriggerActionHandler.instance.execute(message);

			// Requested to specifically click an area ID
			if (event.areaId) {
				const area = this.screenList
					.map((v) => v.areas)
					.flat()
					.find((v) => v.id == event.areaId);
				// Area not found or disabled ignore click
				if (!area || area.enabled === false) return;

				const clone = JSON.parse(
					JSON.stringify(message),
				) as TwitchatDataTypes.MessageHeatClickData;
				clone.areaId = event.areaId;

				// Apply cooldown if any
				if (isCooledDown(area, user.id)) return;

				TriggerActionHandler.instance.execute(clone);
				log.targets.push({
					customAreaID: event.areaId,
					x: event.coordinates.x,
					y: event.coordinates.y,
				});
				Logger.instance.log("heat", log);
				// Stop there if user specifically requested to click on a custom area
				// from Twichat Companion extension
				return;
			}

			//Parse all custom areas
			const screens = StoreProxy.heat.screenList;
			const obsScene = StoreProxy.common.currentOBSScene;
			for (const s of screens) {
				//Screen disabled, ignore it
				if (!s.enabled) continue;
				//Check if requested OBS scene is active
				if (s.activeOBSScene && s.activeOBSScene != obsScene) continue;
				//Parse all areas
				for (const a of s.areas) {
					if (a.enabled === false) continue;
					const isInside = Utils.isPointInsidePolygon(
						{ x: event.coordinates.x, y: event.coordinates.y },
						a.points,
					);
					//If click is inside the area and user isn't on cooldown, execute the trigger
					if (isInside && !isCooledDown(a, user.id)) {
						log.targets.push({
							customAreaID: a.id,
							x: event.coordinates.x,
							y: event.coordinates.y,
						});
						const clone = JSON.parse(
							JSON.stringify(message),
						) as TwitchatDataTypes.MessageHeatClickData;
						clone.areaId = a.id;
						TriggerActionHandler.instance.execute(clone);
					}
				}
			}

			//If OBS websocket is not connected, stop there
			if (!OBSWebsocket.instance.connected.value) {
				Logger.instance.log("heat", log);
				return;
			}

			OBSWebsocket.instance.log("Heat click");

			//OBS websocket is connected, check which sources are under pointer.
			//Checks for clickable overlays (spotify, ulule) as well as triggers related to sources
			const rects = await OBSWebsocket.instance.getSourcesDisplayRects();
			const spotifyRoute = StoreProxy.router.resolve({
				name: "overlay",
				params: { id: "music" },
			}).href;
			const ululeRoute = StoreProxy.router.resolve({
				name: "overlay",
				params: { id: "ulule" },
			}).href;
			const ululeProject = DataStore.get(DataStore.ULULE_PROJECT);
			const px = event.coordinates.x;
			const py = event.coordinates.y;

			//Init trigger data template
			const action: TriggerActionChatData = {
				id: Utils.getUUID(),
				text: "",
				type: "chat",
				sendAsReply: false,
			};
			const trigger: TriggerData = {
				id: Utils.getUUID(),
				type: TriggerTypes.TWITCHAT_MESSAGE,
				enabled: true,
				actions: [],
				cooldown: {
					user: 0,
					global: 0,
					alert: false,
				},
			};
			const chaninfo = user.channelInfo[channelId]!;
			const event_data: TwitchatDataTypes.HeatClickData = {
				id: Utils.getUUID(),
				anonymous,
				x: 0,
				y: 0,
				channelId,
				uid: user.id,
				login: user.login,
				rotation: 0,
				scaleX: 0,
				scaleY: 0,
				isBroadcaster: chaninfo.is_broadcaster,
				isSub: chaninfo.is_subscriber || false,
				isBan: chaninfo.is_banned,
				isMod: chaninfo.is_moderator,
				isVip: chaninfo.is_vip,
				isFollower: chaninfo.is_following || false,
				followDate: chaninfo.following_date_ms,
				testMode: event.testMode || false,
				alt: event.alt || false,
				ctrl: event.ctrl || false,
				shift: event.shift || false,
				twitchatOverlayID: "",
				page: "",
			};

			const clickEventDataTemplate: {
				requestType: string;
				vendorName: string;
				requestData: { event_name: string; event_data: TwitchatDataTypes.HeatClickData };
			} = {
				requestType: "emit_event",
				vendorName: "obs-browser",
				requestData: {
					event_name: "heat-click",
					event_data: event_data,
				},
			};

			//Check if a distortion targetting current OBS scene exists
			for (const d of this.distortionList) {
				//Ignore disabled and trigger-only distortions
				if (!d.enabled || d.triggerOnly) continue;
				//Ignore distortions not linked to a scene
				if (d.obsItemPath.source.name || d.obsItemPath.groupName) continue;
				//Ignore distortions not linked to a scene
				// if(d.obsItemPath.sceneName != StoreProxy.common.currentOBSScene) continue;

				OBSWebsocket.instance.log(
					'Reroute click from scene "' +
						d.obsItemPath.sceneName +
						'" to overlay ID "' +
						d.id +
						'"',
				);
				const clickClone = JSON.parse(
					JSON.stringify(clickEventDataTemplate),
				) as typeof clickEventDataTemplate;
				clickClone.requestData.event_data.twitchatOverlayID = d.id;
				clickClone.requestData.event_data.x = event.coordinates.x;
				clickClone.requestData.event_data.y = event.coordinates.y;
				clickClone.requestData.event_data.scaleX = 1;
				clickClone.requestData.event_data.scaleY = 1;
				void OBSWebsocket.instance.socket.call("CallVendorRequest", {
					requestType: clickClone.requestType,
					vendorName: clickClone.vendorName,
					requestData: clickClone.requestData as unknown as JsonObject,
				});
				log.targets.push({
					distortiontID: d.id,
					x: event.coordinates.x,
					y: event.coordinates.y,
				});
			}

			// Parse all available OBS sources
			const distortionRerouted: { [key: string]: boolean } = {};
			mainloop: for (const rect of rects.sources) {
				const x = rects.canvas.width * px;
				const y = rects.canvas.height * py;
				const bounds = rect.transform;
				const tl = {
					x: bounds.globalTL!.x + (bounds.cropLeft || 0),
					y: bounds.globalTL!.y + (bounds.cropTop || 0),
				}!;
				const tr = {
					x: bounds.globalTR!.x - (bounds.cropRight || 0),
					y: bounds.globalTR!.y + (bounds.cropTop || 0),
				}!;
				const br = {
					x: bounds.globalBR!.x - (bounds.cropRight || 0),
					y: bounds.globalBR!.y - (bounds.cropBottom || 0),
				}!;
				const bl = {
					x: bounds.globalBL!.x + (bounds.cropLeft || 0),
					y: bounds.globalBL!.y - (bounds.cropBottom || 0),
				}!;
				const polygon = [tl, tr, br, bl];
				const isInside = Utils.isPointInsidePolygon({ x, y }, polygon);

				OBSWebsocket.instance.log(
					'Is click inside source "' + rect.source.sourceName + '"? ' + isInside,
				);

				//Click is outside OBS source, ingore it
				if (!isInside) continue;

				//Execute triggers related to that source
				const clone = JSON.parse(JSON.stringify(message)) as typeof message;
				clone.obsSource = rect.source.sourceName;
				TriggerActionHandler.instance.execute(clone, event.testMode);

				//Compute click position relative to the browser source
				const rotatedClick = Utils.rotatePointAround(
					{ x, y },
					{ x: rect.transform.globalCenterX!, y: rect.transform.globalCenterY! },
					-rect.transform.globalRotation!,
				);
				const rotatedTL = Utils.rotatePointAround(
					rect.transform.globalTL!,
					{ x: rect.transform.globalCenterX!, y: rect.transform.globalCenterY! },
					-rect.transform.globalRotation!,
				);
				rotatedClick.x -= rotatedTL.x;
				rotatedClick.y -= rotatedTL.y;
				const dx = Math.sqrt(
					Math.pow(bounds.globalTR!.x - bounds.globalTL!.x, 2) +
						Math.pow(bounds.globalTR!.y - bounds.globalTL!.y, 2),
				);
				const dy = Math.sqrt(
					Math.pow(bounds.globalBL!.x - bounds.globalTL!.x, 2) +
						Math.pow(bounds.globalBL!.y - bounds.globalTL!.y, 2),
				);
				const percentX = rotatedClick.x / dx;
				const percentY = rotatedClick.y / dy;
				const clickEventData = JSON.parse(
					JSON.stringify(clickEventDataTemplate),
				) as typeof clickEventDataTemplate;
				clickEventData.requestData.event_data.x = percentX;
				clickEventData.requestData.event_data.y = percentY;
				clickEventData.requestData.event_data.rotation = rect.transform.globalRotation!;
				clickEventData.requestData.event_data.scaleX = rect.transform.globalScaleX!;
				clickEventData.requestData.event_data.scaleY = rect.transform.globalScaleY!;

				log.targets.push({
					obsSource: rect.source.sourceName || rect.sceneName,
					x: percentX,
					y: percentY,
				});

				//If a distortion targets the current element, reroute events to its related browser source
				for (const d of this.distortionList) {
					//If distortion has already been triggered, avoid potential other triggers
					if (distortionRerouted[d.id] === true) {
						continue mainloop;
					}

					//Ignore disabled and trigger-only distortions
					if (!d.enabled || d.triggerOnly) {
						continue;
					}

					//Only check for group and source targets. Scene target are parsed before
					const name = d.obsItemPath.source.name || d.obsItemPath.groupName;

					//Is click on source ?
					if (rect.sceneName == name || rect.source.sourceName == name) {
						distortionRerouted[d.id] = true;
						const clickClone = JSON.parse(
							JSON.stringify(clickEventData),
						) as typeof clickEventData;
						clickClone.requestData.event_data.twitchatOverlayID = d.id;
						OBSWebsocket.instance.log(
							'Reroute click from "' +
								rect.source.sourceName +
								'" to overlay ID "' +
								d.id +
								'"',
						);
						void OBSWebsocket.instance.socket.call("CallVendorRequest", {
							requestType: clickClone.requestType,
							vendorName: clickClone.vendorName,
							requestData: clickClone.requestData as unknown as JsonObject,
						});
						log.targets.push({ distortiontID: d.id, x: percentX, y: percentY });
					}
				}

				//If it's a browser source throw an "heat-click" event on the page with
				//all necessary info about the click
				//If it's a spotify or ulule overlay execute any requested action
				if (rect.source.inputKind == "browser_source") {
					const settings = await OBSWebsocket.instance.getSourceSettings<{
						is_local_file: boolean;
						url: string;
						local_file: string;
					}>(rect.source.sourceName);
					let url: string = settings.inputSettings.url as string;
					const isLocalFile = settings.inputSettings.is_local_file === true;
					if (isLocalFile) {
						url = (settings.inputSettings.local_file as string) || "";
					}

					let overlayID = "";
					if (!isLocalFile) {
						try {
							const parsedUrl = new URL(url);
							overlayID = parsedUrl.searchParams.get("twitchat_overlay_id") || "";
						} catch (_error) {}
					}

					const clickClone = JSON.parse(
						JSON.stringify(clickEventData),
					) as typeof clickEventData;
					clickClone.requestData.event_data.page = await Utils.sha256(url);
					clickClone.requestData.event_data.twitchatOverlayID = overlayID;
					//Send click info to browser source
					void OBSWebsocket.instance.socket.call("CallVendorRequest", {
						requestType: clickClone.requestType,
						vendorName: clickClone.vendorName,
						requestData: clickClone.requestData as unknown as JsonObject,
					});

					//Spotify overlay
					if (
						url &&
						url.indexOf(spotifyRoute) > -1 &&
						StoreProxy.chat.botMessages.heatSpotify.enabled &&
						SpotifyHelper.instance.isPlaying
					) {
						//If anon users are not allowed, skip
						if (anonymous && StoreProxy.chat.botMessages.heatSpotify.allowAnon !== true)
							continue;

						const t = JSON.parse(JSON.stringify(trigger)) as typeof trigger;
						const a = JSON.parse(JSON.stringify(action)) as typeof action;
						t.id = "heat_spotify_click"; //Don't make this a random value or cooldown will break as it's based on this ID !
						a.text = StoreProxy.chat.botMessages.heatSpotify.message;
						t.cooldown!.global = StoreProxy.chat.botMessages.heatSpotify.cooldown!;
						t.actions.push(a);

						void TriggerActionHandler.instance.executeTrigger(
							t,
							message,
							event.testMode == true,
						);
						log.targets.push({ spotify: true, x: percentX, y: percentY });
					}
					if (
						url &&
						url.indexOf(ululeRoute) > -1 &&
						StoreProxy.chat.botMessages.heatUlule.enabled &&
						ululeProject
					) {
						//If anon users are not allowed, skip
						if (anonymous && StoreProxy.chat.botMessages.heatUlule.allowAnon !== true)
							continue;

						const t = JSON.parse(JSON.stringify(trigger)) as typeof trigger;
						const a = JSON.parse(JSON.stringify(action)) as typeof action;
						t.id = "heat_ulule_click"; //Don't make this a random value or cooldown will break as it's based on this ID !
						a.text = StoreProxy.chat.botMessages.heatUlule.message;
						t.cooldown!.global = StoreProxy.chat.botMessages.heatUlule.cooldown!;
						t.actions.push(a);

						void TriggerActionHandler.instance.executeTrigger(
							t,
							message,
							event.testMode == true,
						);
						log.targets.push({ ulule: true, x: percentX, y: percentY });
					}
				}
			}

			/**
			 * Send all available OBS source rects to the browser sources.
			 * This is used by the heat overlay debug view:
			 * @see OverlayHeatDebug.vue
			 */
			const rectPoints: number[][] = [];
			rects.sources.forEach((v) => {
				const points = [
					v.transform.globalTL!.x,
					v.transform.globalTL!.y,
					v.transform.globalTR!.x,
					v.transform.globalTR!.y,
					v.transform.globalBR!.x,
					v.transform.globalBR!.y,
					v.transform.globalBL!.x,
					v.transform.globalBL!.y,
				];
				rectPoints.push(points);
			});
			void OBSWebsocket.instance.socket.call("CallVendorRequest", {
				requestType: "emit_event",
				vendorName: "obs-browser",
				requestData: {
					event_name: "heat-rects",
					//Sending as string because vendor request doesn't seem to handle array of numbers.
					//I receive an empty array on the other side
					event_data: { rects: JSON.stringify(rectPoints) },
				},
			});
			Logger.instance.log("heat", log);
		},

		async deleteDistorsion(data: TwitchatDataTypes.HeatDistortionData): Promise<void> {
			for (let i = 0; i < this.distortionList.length; i++) {
				const d = this.distortionList[i]!;
				if (d.id == data.id) {
					this.distortionList.splice(i, 1);
				}
			}

			let sourceName = "";
			if (data.obsItemPath.source.name) sourceName = data.obsItemPath.source.name;
			else if (data.obsItemPath.groupName) sourceName = data.obsItemPath.groupName;
			else if (data.obsItemPath.sceneName) sourceName = data.obsItemPath.sceneName;

			//Attempt to cleanup OBS from related filter and sources.
			//Won't work if user changed the filter's name or browser source's name
			//Won't work if user created filter and brower source manually instead of
			//the 1-click install button
			if (data.browserSourceName) {
				//The browser source is registered on the value object, remove it
				try {
					const res = await OBSWebsocket.instance.socket.call("GetSceneItemId", {
						sceneName: data.obsItemPath.sceneName,
						sourceName: data.browserSourceName,
					});
					if (res.sceneItemId) {
						await OBSWebsocket.instance.socket.call("RemoveSceneItem", {
							sceneName: data.obsItemPath.sceneName,
							sceneItemId: res.sceneItemId,
						});
					}
				} catch (_error) {
					console.log("No source found on given scene for given ID", {
						sceneName: data.obsItemPath.sceneName,
						sourceName: data.browserSourceName,
					});
				}
			} else {
				//The browser is unknown because user created the overlay manualy
				//Get the filter's params to extract the browser source name
				//TODO
				// const filters = await OBSWebSocket.instance.getSourceFilters(sourceName);
				// if(filters.length == 0) return;
				// const filter = filters.find(v=>v.filterKind == "shadertastic_filter");
				// console.log(filter);
				// await OBSWebSocket.instance.sea("RemoveSceneItem", {sceneName:data.obsItemPath.sceneName, sceneItemId:res.sceneItemId});
				// if(filter) {
				// 	const data = (filter.filterSettings as any).displacement_map_source.displacement_map;
				// 	OBSWebSocket.instance.socket.call("RemoveSourceFilter", {filterName:data.filterName, sourceName}).catch(()=>{
				// 		console.log("No filter found with given name on givent source", {filterName:data.filterName, sourceName});
				// 	});
				// }
			}

			if (data.filterName) {
				OBSWebsocket.instance.socket
					.call("RemoveSourceFilter", { filterName: data.filterName, sourceName })
					.catch(() => {
						console.log("No filter found with given name on given source", {
							filterName: data.filterName,
							sourceName,
						});
					});
			}
			this.saveDistorsions();
		},

		async saveDistorsions(): Promise<void> {
			DataStore.set(DataStore.OVERLAY_DISTORTIONS, this.distortionList);

			for (let i = 0; i < this.distortionList.length; i++) {
				PublicAPI.instance.broadcast("ON_DISTORT_OVERLAY_CONFIGS", {
					params: this.distortionList[i]!,
				});
			}
		},
	} satisfies StoreActions<"heat", IHeatState, IHeatGetters, IHeatActions>,
});

if (import.meta.hot) {
	import.meta.hot.accept(acceptHMRUpdate(storeHeat, import.meta.hot));
}
