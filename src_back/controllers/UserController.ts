import { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import * as fs from "fs";
import { LRUCache } from "lru-cache";
import * as path from "path";
import Config from "../utils/Config.js";
import { validateUserData } from "../utils/DataSchema.js";
import DiffUtils from "../utils/DiffUtils.js";
import Logger from "../utils/Logger.js";
import Utils from "../utils/Utils.js";
import AbstractController from "./AbstractController.js";
import DiscordController from "./DiscordController.js";
import MaintenanceController from "./MaintenanceController.js";
import { PatreonMember } from "./PatreonController.js";
import SSEController from "./SSEController.js";
import TwitchExtensionController from "./TwitchExtensionController.js";

/**
 * Cached heat screen areas ready to serve to clients
 */
type CachedHeatAreas = {
	areas: HeatExtensionArea[];
	json: string;
};

interface HeatExtensionArea {
	id: string;
	/**
	 * Is area enabled?
	 */
	enabled?: boolean;
	/**
	 * Area title, shown on twitchat companion
	 */
	title?: string;
	/**
	 * Show this area on the extension?
	 * (only for twitchat companion)
	 */
	showAreaOnExtension?: boolean;
	/**
	 * Cooldown in seconds
	 * Areas will be disabled
	 */
	cooldown_s?: number;
	/**
	 * Users allowed to click this area.
	 * Area will be shown on extension only if they have the permissions
	 */
	permissions?: {
		/**
		 * Allow followers ?
		 */
		follower: boolean;
		/**
		 * Allow moderators ?
		 */
		mods: boolean;
		/**
		 * Allow VIPS ?
		 */
		vips: boolean;
		/**
		 * Allow subscribers ?
		 */
		subs: boolean;
		/**
		 * Allow everyone
		 */
		all: boolean;
	};
	/**
	 * Areas points
	 */
	points: {
		/**
		 * X position in percent
		 */
		x: number;
		/**
		 * Y position in percent
		 */
		y: number;
	}[];
}

interface HeatScreenData {
	id: string;
	enabled: boolean;
	active?: boolean;
	activeOBSScene: string;
	areas: HeatExtensionArea[];
}

/**
 * Created : 13/03/2022
 */
export default class UserController extends AbstractController {
	/**
	 * LRU cache for user data versions (prevents unbounded growth)
	 * Keyed by the data file owner, not the caller, so accounts sharing
	 * the same data are checked against each other's saves.
	 */
	private _lastUserDataVersion = new LRUCache<string, number>({
		max: 10000,
		ttl: 1000 * 60 * 60 * 24, // 24 hours
	});

	/**
	 * Cache of active heat screen areas per user (Twitch extension exposure).
	 * Invalidated explicitly via DELETE /api/user/heat_areas/cache.
	 */
	private _heatAreasCache = new LRUCache<string, CachedHeatAreas>({
		max: 10000,
		ttl: 1000 * 60 * 60, // 1 hour
	});

	/**
	 * Failed gift code attempts per user, to throttle brute forcing
	 */
	private static readonly GIFT_CODE_MAX_ATTEMPTS = 5;

	/**
	 * Body limit of the encrypt route.
	 */
	private static readonly ENCRYPT_MAX_BODY_SIZE = 5 * 1024 * 1024;

	/**
	 * Body limit of the user data routes. The data comes from the browser's
	 * localStorage (capped around 5M chars) and the biggest real files are
	 * ~0.5MB.
	 */
	private static readonly USER_DATA_MAX_BODY_SIZE = 6 * 1024 * 1024;
	private _giftCodeAttempts = new LRUCache<string, number>({
		max: 1000,
		ttl: 2000 * 60 * 60, // 1 hour
	});

	private extensionController!: TwitchExtensionController;

	constructor(
		public server: FastifyInstance,
		private discordController: DiscordController,
	) {
		super();
	}

	/********************
	 * GETTER / SETTERS *
	 ********************/

	public setTwitchExtensionController(controller: TwitchExtensionController): void {
		this.extensionController = controller;
	}

	/******************
	 * PUBLIC METHODS *
	 ******************/
	public async initialize(): Promise<UserController> {
		this.server.get(
			"/api/user",
			async (request, response) => await this.getUserState(request, response),
		);
		this.server.get(
			"/api/user/all",
			async (request, response) => await this.getAllUsers(request, response),
		);
		this.server.get(
			"/api/user/data",
			async (request, response) => await this.getUserData(request, response),
		);
		this.server.get(
			"/api/user/data/backup",
			async (request, response) => await this.getUserData(request, response, true),
		);
		const userDataBodyLimit = { bodyLimit: UserController.USER_DATA_MAX_BODY_SIZE };
		this.server.post(
			"/api/user/data",
			userDataBodyLimit,
			async (request, response) => await this.postUserData(request, response),
		);
		this.server.post(
			"/api/user/data/backup",
			userDataBodyLimit,
			async (request, response) => await this.postUserDataBackup(request, response),
		);
		this.server.post(
			"/api/user/gift_premium",
			async (request, response) => await this.postGiftPremium(request, response),
		);
		this.server.delete(
			"/api/user/data",
			async (request, response) => await this.deleteUserData(request, response),
		);
		this.server.delete(
			"/api/auth/dataShare",
			async (request, response) => await this.deleteDataShare(request, response),
		);

		this.server.delete(
			"/api/user/heat_areas/cache",
			async (request, response) => await this.deleteHeatAreasCache(request, response),
		);

		this.server.get(
			"/api/user/settingsPreset",
			async (request, response) => await this.getSettingsPresets(request, response),
		);
		this.server.post(
			"/api/user/settingsPreset",
			async (request, response) => await this.postSettingsPresets(request, response),
		);

		this.server.post(
			"/api/user/data/encrypt",
			{ bodyLimit: UserController.ENCRYPT_MAX_BODY_SIZE },
			async (request, response) => await this.encryptData(request, response),
		);
		this.server.post(
			"/api/user/data/decrypt",
			async (request, response) => await this.decryptData(request, response),
		);

		super.preloadData();
		return this;
	}

	/**
	 * Get the heat screen areas a user wants exposed through the Twitch extension.
	 * Only areas of "active" heat screens whose `showAreaOnExtension` flag is true are returned.
	 * Returns an empty array if the user is not premium.
	 */
	public async getCachedHeatScreenAreas(uid: string): Promise<CachedHeatAreas> {
		if (!/^[0-9]+$/.test(uid)) return { areas: [], json: "[]" };

		const cached = this._heatAreasCache.get(uid);
		if (cached) return cached;

		if ((await super.getUserPremiumState(uid)) === "no") {
			return this.setHeatAreasCache(uid, []);
		}

		// Channel may be using another account's data
		const userFilePath = path.join(Config.USER_DATA_PATH, `${super.getSharedUID(uid)}.json`);
		let areas: HeatExtensionArea[] = [];
		try {
			const raw = await Utils.readFileAsync(userFilePath, { encoding: "utf8" });
			const data = JSON.parse(raw) as { heatScreens?: HeatScreenData[] };
			const screens = data.heatScreens ?? [];
			areas = screens
				.filter((screen) => screen.active === true)
				.flatMap((screen) =>
					(screen.areas ?? [])
						.filter(
							(area) => area.showAreaOnExtension === true && area.enabled !== false,
						)
						.map((v) => {
							return {
								id: v.id,
								title: v.title,
								cooldown_s: v.cooldown_s,
								permissions: v.permissions,
								points: v.points
									// Cap numbers precisions
									.map((p) => ({
										x: parseFloat(p.x.toFixed(6)),
										y: parseFloat(p.y.toFixed(6)),
									}))
									// Make sure only valid points are returned
									.filter((p) => !isNaN(p.x) && !isNaN(p.y)),
							};
						}),
				);
		} catch {
			areas = [];
		}

		return this.setHeatAreasCache(uid, areas);
	}

	/*******************
	 * PRIVATE METHODS *
	 *******************/

	/**
	 * Serialiazes given areas to cache.
	 */
	private setHeatAreasCache(uid: string, areas: HeatExtensionArea[]): CachedHeatAreas {
		const entry: CachedHeatAreas = { areas, json: JSON.stringify(areas) };
		this._heatAreasCache.set(uid, entry);
		return entry;
	}

	/**
	 * Invalidate the active heat screen areas cache for the calling user
	 * and every account sharing the same data.
	 */
	private async deleteHeatAreasCache(request: FastifyRequest, response: FastifyReply) {
		const userInfo = await super.twitchUserGuard(request, response);
		if (userInfo == false) return;

		const group = super.getDataSharingGroup(super.getSharedUID(userInfo.user_id));
		await Promise.all(
			group.map(async (uid) => {
				this._heatAreasCache.delete(uid);

				// Rebuild cache before notifying everyone
				await this.getCachedHeatScreenAreas(uid);

				await this.extensionController.notifyStateUpdate(uid);
			}),
		);

		response.header("Content-Type", "application/json");
		response.status(200);
		response.send(JSON.stringify({ success: true }));
	}

	/**
	 * Get a user's donor/admin state
	 */
	private async getUserState(request: FastifyRequest, response: FastifyReply) {
		const userInfo = await super.twitchUserGuard(request, response);
		if (userInfo == false) return;

		const uid = userInfo.user_id;
		type PremiumStates = "earlyDonor" | "patreon" | "lifetime" | "gifted" | "";
		let premiumType: PremiumStates = "";
		let donorLevel: number = -1;
		let amount: number = -1;
		let lifetimePercent: number = 0;

		// Load donors list with caching
		const donorsJson = await this.readCachedJsonFile<{ [key: string]: number }>(
			Config.donorsList,
			{},
		);
		if (donorsJson.hasOwnProperty(uid)) {
			amount = donorsJson[uid]!;
			donorLevel = Config.donorsLevels.findIndex((v) => v >= amount) - 1;
			lifetimePercent = amount / Config.lifetimeDonorThreshold;
		}

		// Update user's storage file to get a little idea on how many people use twitchat
		const userFilePath = Config.USER_DATA_PATH + uid + ".json";
		try {
			await fs.promises.access(userFilePath);
			// File exists, update mtime (fire and forget)
			await fs.promises.utimes(userFilePath, new Date(), new Date()).catch(() => {
				/* ignore */
			});
		} catch {
			// File doesn't exist, create it
			await fs.promises.writeFile(userFilePath, JSON.stringify({}), "utf8");
		}

		// Is got gifted premium?
		if (premiumType == "" && AbstractController._giftedPremium[uid] === true) {
			premiumType = "gifted";
		}

		// Is user an early donor of twitchat?
		if (premiumType == "" && AbstractController._earlyDonors[uid] === true) {
			premiumType = "earlyDonor";
		}

		// Has user donated enough to be lifetime premium?
		if (premiumType == "" && amount >= Config.lifetimeDonorThreshold) {
			premiumType = "lifetime";
		}

		// Check if user has a patreon webhook secret (with caching)
		let patreonLinked = false;
		const patreonWebhookSecrets = await this.readCachedJsonFile<{
			[key: string]: { twitchId: string; secret: string };
		}>(Config.patreonUid2WebhookSecret, {});
		for (const key in patreonWebhookSecrets) {
			if (patreonWebhookSecrets[key]!.twitchId === uid) {
				patreonLinked = true;
				break;
			}
		}

		// Is user part of Patreon donors? (with caching)
		const jsonP2T = await this.readCachedJsonFile<{ [key: string]: string }>(
			Config.twitch2Patreon,
			{},
		);
		const patreonID = jsonP2T[uid];
		if (premiumType == "" && patreonID) {
			const jsonPMembers = await this.readCachedJsonFile<PatreonMember[]>(
				Config.patreonMembers,
				[],
			);
			if (jsonPMembers.findIndex((v) => v.id === patreonID) > -1) {
				premiumType = "patreon";
			}
		}

		// if user isn't premium and not yet linked to a patreon member but has connected
		// with patreon in twitchat. Consider they're pending complete linking with patreon
		// membership
		let patreonLinkPending = false;
		if (premiumType == "" && !patreonID) {
			const patreonTokens = await this.readCachedJsonFile<Record<string, string>>(
				Config.twitch2PatreonToken,
				{},
			);
			patreonLinkPending = patreonTokens.hasOwnProperty(uid);
		}

		// Get users's feature flags
		type Flag = (typeof Config.FEATURE_FLAGS)[number];
		const flagsMap = await this.readCachedJsonFile<{ [key in Flag]?: string[] }>(
			Config.FEATURE_FLAGS_PATH,
			{},
		);
		const features = await Utils.getUserFeatureFlags(uid, flagsMap);

		const has_api_key = fs.existsSync(path.join(Config.API_KEYS_PATH, uid + ".pem"));

		const data: {
			dataSharing: string[];
			dataOwner: string;
			donorLevel: number;
			isAdmin?: true;
			premiumType: PremiumStates;
			lifetimePercent: number;
			patreonLinked?: true;
			patreonLinkPending?: true;
			discordLinked?: true;
			features?: Flag[];
			has_api_key: boolean;
		} = {
			donorLevel,
			lifetimePercent,
			premiumType,
			dataSharing: super.getDataSharingList(uid),
			dataOwner: super.getSharedUID(uid),
			has_api_key,
		};
		if (Config.credentials.admin_ids.includes(uid)) {
			data.isAdmin = true;
		}

		if (DiscordController.isDiscordLinked(uid) === true) {
			data.discordLinked = true;
		}

		if (Config.FORCE_NON_PREMIUM && Config.LOCAL_TESTING) {
			data.premiumType = "";
		}

		if (patreonLinked) {
			data.patreonLinked = true;
		}

		if (patreonLinkPending) {
			data.patreonLinkPending = true;
		}

		if (features.length > 0) {
			data.features = features;
		}

		response.header("Content-Type", "application/json");
		response.status(200);
		response.send(JSON.stringify({ success: true, data }));
	}

	/**
	 * Get/set a user's data
	 */
	private async getUserData(request: FastifyRequest, response: FastifyReply, backup = false) {
		const userInfo = await super.twitchUserGuard(request, response);
		if (userInfo == false) return;

		const requestedUid: string = (request.query as any).uid ?? userInfo.user_id;
		// callerDataUid contains either our own UID or the UID of the account that
		// shared their data with us.
		const callerDataUid: string = super.getSharedUID(userInfo.user_id);

		const isSelf = requestedUid === userInfo.user_id;
		// Make sure data we want to access matches the requested one
		const isSharedToCaller = callerDataUid === requestedUid;
		// If we're admin, just accept
		const isAdmin = Config.credentials.admin_ids.indexOf(userInfo.user_id) > -1;
		if (!isSelf && !isSharedToCaller && !isAdmin) {
			response.header("Content-Type", "application/json");
			response.status(403);
			response.send(
				JSON.stringify({
					success: false,
					error: "You're not allowed to access this user's data",
					errorCode: "FORBIDDEN",
				}),
			);
			return;
		}

		const uid: string = isAdmin && !isSelf ? super.getSharedUID(requestedUid) : callerDataUid;

		//Validate UID to prevent path traversal
		if (!/^[0-9]+$/.test(uid)) {
			response.header("Content-Type", "application/json");
			response.status(400);
			response.send(
				JSON.stringify({
					success: false,
					error: "Invalid user ID",
					errorCode: "INVALID_UID",
				}),
			);
			return;
		}

		//Get users' data
		let userFilePath = path.join(Config.USER_DATA_PATH, `${uid}.json`);
		if (backup == true) {
			userFilePath = path.join(Config.USER_DATA_BACKUP_PATH, `${uid}.json`);
		}

		try {
			let data: string;
			try {
				data = await Utils.readFileAsync(userFilePath, { encoding: "utf8" });
			} catch (error) {
				// Check if we're using data another user shared with us but deleted.
				const isStaleShareLink =
					!backup &&
					uid === callerDataUid &&
					uid !== userInfo.user_id &&
					(error as NodeJS.ErrnoException).code === "ENOENT";
				if (!isStaleShareLink) throw error;

				Logger.warn(
					"[DATA] Data shared by user " + uid + " not found, unlinking " + userInfo.login,
				);
				// Sharer deleted their data, drop the link and restore our own previous data
				super.disableUserDataSharing(userInfo.user_id, uid, false);
				this._lastUserDataVersion.delete(userInfo.user_id);
				const ownFilePath = path.join(Config.USER_DATA_PATH, `${userInfo.user_id}.json`);
				data = await Utils.readFileAsync(ownFilePath, { encoding: "utf8" });
			}
			response.header("Content-Type", "application/json");
			response.status(200);
			response.send(JSON.stringify({ success: true, data: JSON.parse(data) }));
		} catch {
			response.header("Content-Type", "application/json");
			response.status(404);
			response.send(JSON.stringify({ success: false }));
		}
	}

	/**
	 * Saves an emergency backup after a massive fail of mine...
	 */
	private async postUserDataBackup(request: FastifyRequest, response: FastifyReply) {
		const userInfo = await super.twitchUserGuard(request, response);
		if (userInfo == false) return;

		if (request.headers["force"]) Logger.info("FORCE BACKUP", userInfo.login);

		//Get users' data
		const userFilePath = Config.USER_DATA_BACKUP_PATH + userInfo.user_id + ".json";
		const forceBackup = request.headers["force"] == "true";

		let fileExists = false;
		try {
			await fs.promises.access(userFilePath);
			fileExists = true;
		} catch {
			/* file doesn't exist */
		}

		if (!fileExists || forceBackup) {
			const body: any = request.body;
			await Utils.writeFileAtomic(userFilePath, JSON.stringify(body));
		}
		response.header("Content-Type", "application/json");
		response.status(200);
		response.send(JSON.stringify({ success: true }));
	}

	/**
	 * Get/set a user's data
	 */
	private async postUserData(request: FastifyRequest, response: FastifyReply) {
		// refuse to write data from outdated app version (lower major)
		if (MaintenanceController.refuseOutdatedApp(request, response)) return;

		const userInfo = await super.twitchUserGuard(request, response);
		if (userInfo == false) return;
		const body: any = request.body as any;
		const data: any = body.data;
		const forcedUpload = body.forced === true;

		//Get users' data
		const uid = super.getSharedUID(userInfo.user_id);

		//Validate UID to prevent path traversal
		if (!/^[0-9]+$/.test(uid)) {
			response.header("Content-Type", "application/json");
			response.status(400);
			response.send(
				JSON.stringify({
					success: false,
					error: "Invalid user ID",
					errorCode: "INVALID_UID",
				}),
			);
			return;
		}
		if (!data || typeof data !== "object" || Array.isArray(data)) {
			response.header("Content-Type", "application/json");
			response.status(400);
			response.send(
				JSON.stringify({
					success: false,
					error: "Missing or invalid data",
					errorCode: "INVALID_DATA_FORMAT",
				}),
			);
			return;
		}
		const userFilePath = Config.USER_DATA_PATH + uid + ".json";
		const version = request.headers["app-version"];

		//avoid saving private data to server
		delete data.obsPass;
		delete data.oAuthToken;

		// body.data["p:slowMode"] = true;//Uncomment to test JSON diff

		//Test data format
		try {
			// Initialize local data version for this data file
			if (!this._lastUserDataVersion.has(uid)) {
				let version = 0;
				try {
					const refJson = await Utils.readFileAsync(userFilePath, "utf-8");
					version = JSON.parse(refJson).saveVersion;
				} catch {
					/* file doesn't exist or parse error */
				}
				this._lastUserDataVersion.set(uid, version || 0);
				Logger.info(
					"[DATA] Init local cache:",
					userInfo.login,
					data.saveVersion,
					this._lastUserDataVersion.get(uid)?.toString() ?? "???",
				);
			}

			const cachedVersion = this._lastUserDataVersion.get(uid) ?? 0;

			// If forcing data upload, make its version above the minimum expected one
			if (forcedUpload && cachedVersion != undefined) {
				Logger.info(
					"[DATA] Force data upload:",
					userInfo.login,
					data.saveVersion,
					cachedVersion.toString(),
				);
				data.saveVersion = cachedVersion + 1;
				Logger.info("                 :", data.saveVersion, cachedVersion.toString());
			}

			// Data outdated?
			if (data.saveVersion <= cachedVersion) {
				// Count connexions of every account writing to this data file
				const connexions = super
					.getDataSharingGroup(uid)
					.reduce((total, v) => total + SSEController.countUserConnexions(v), 0);
				Logger.warn(
					"[DATA]",
					userInfo.login +
						" has outdated data version. Got " +
						data.saveVersion +
						" but expected > " +
						cachedVersion +
						". Has " +
						connexions +
						" active connexions",
				);
				if (connexions > 1) {
					// Stop saving if there are more than 1 active connections until I figure out why
					// someone got warned with only 1 active connection
					response.header("Content-Type", "application/json");
					response.status(409);
					response.send(
						JSON.stringify({
							success: false,
							error:
								"outdated data version. Got " +
								data.saveVersion +
								" but expected > " +
								cachedVersion,
							errorCode: "OUTDATED_DATA_VERSION",
						}),
					);
					return;
				}
			}

			// Serialize before validation
			const rawData = JSON.stringify(data);

			// Values that don't match the schema are dropped, the rest is saved.
			// Server code reading these files (bingo, quiz, heat areas, Ko-fi...)
			// relies on the schema, so nothing invalid is ever written.
			const validation = validateUserData(data);
			const errorsFilePath = Config.USER_DATA_PATH + uid + "_errors.json";
			if (validation.fixes.length > 0) {
				const first = validation.fixes[0]!;
				Logger.error(
					(validation.valid
						? validation.fixes.length + " invalid value(s) dropped from "
						: "Too many invalid values, refused ") +
						userInfo.login +
						"'s data (v" +
						version +
						"), first: " +
						first.path +
						" " +
						first.message,
				);
				// Save schema errors, 100 max but always the last one as it's the one
				// that refused the data, if any (fire and forget)
				const fixes = validation.fixes;
				const saved = fixes.length > 100 ? [...fixes.slice(0, 99), fixes.at(-1)] : fixes;
				void fs.promises
					.writeFile(errorsFilePath, JSON.stringify(saved), "utf-8")
					.catch(() => {});
			} else {
				// Remove old error file if exists (fire and forget)
				void fs.promises.unlink(errorsFilePath).catch(() => {});
			}
			if (!validation.valid) {
				const last = validation.fixes[validation.fixes.length - 1];
				response.header("Content-Type", "application/json");
				response.status(400);
				response.send(
					JSON.stringify({
						success: false,
						error:
							"Invalid data format" +
							(last ? ": " + last.path + " " + last.message : ""),
						errorCode: "INVALID_DATA_FORMAT",
					}),
				);
				return;
			}

			this._lastUserDataVersion.set(uid, data.saveVersion);

			const cleanData = JSON.stringify(data);
			await Utils.writeFileAtomic(userFilePath, cleanData);

			// Discord servers are linked to the caller's account, not to the data owner
			if (data.discordParams) {
				this.discordController.updateParams(userInfo.user_id, data.discordParams);
			}

			response.header("Content-Type", "application/json");
			response.status(200);
			response.send(
				JSON.stringify({
					success: true,
					version: this._lastUserDataVersion.get(uid),
				}),
			);

			// schemaValidator() is supposed to tell if the format is valid or not.
			// Because we enabled "removeAdditional" option, no error will be thrown
			// if a field is not in the schema. Instead it will simply remove it.
			// V9+ of the lib is supposed to allow us to retrieve the removed props,
			// but it doesn't yet. As a workaround we diff the data before and after
			// validation.
			setImmediate(() => {
				try {
					const cleanupFilePath = Config.USER_DATA_PATH + uid + "_cleanup.json";
					// Only diff if raw json do not match
					let diff: ReturnType<typeof DiffUtils.getDroppedProps> = [];
					if (cleanData !== rawData) {
						// Drop the invalid values from the raw data as well. They're
						// listed in the errors file, and removing array items would
						// shift indices the diff relies on.
						const original = JSON.parse(rawData);
						validation.replay(original);
						diff = DiffUtils.getDroppedProps(original, data);
					}
					if (diff.length > 0) {
						Logger.error(
							"Invalid format, some data have been removed from " +
								userInfo.login +
								"'s data (v" +
								version +
								")",
						);
						console.log(diff);
						// Fire and forget
						void fs.promises
							.writeFile(cleanupFilePath, JSON.stringify(diff), "utf-8")
							.catch(() => {});
					} else {
						// Fire and forget
						void fs.promises.unlink(cleanupFilePath).catch(() => {});
					}
				} catch (error) {
					// Never let a diagnostic take the process down, the save is done
					Logger.error("Failed diffing dropped props for " + userInfo.login);
					console.log(error);
				}
			});
		} catch (error) {
			Logger.error("User data save failed for " + userInfo.login);
			console.log(error);
			response.header("Content-Type", "application/json");
			response.status(500);
			response.send(
				JSON.stringify({
					success: false,
					error: "User data save failed",
					errorCode: "DATA_SAVE_FAILED",
				}),
			);
		}
	}

	/**
	 * Allows users to get premium gift from code
	 */
	private async postGiftPremium(request: FastifyRequest, response: FastifyReply) {
		const userInfo = await super.twitchUserGuard(request, response);
		if (userInfo == false) return;

		let codeValid: boolean | null = false;
		let premiumState = await super.getUserPremiumState(userInfo.user_id);
		let alreadyLifetimePremium =
			premiumState == "lifetime" || premiumState == "early_gift" || premiumState == "gift";
		// If user isn't lifetime premium already, check if code is valid
		if (!alreadyLifetimePremium) {
			//Throttle guesses. The global 100req/s IP limiter is no obstacle to
			//brute forcing a short code, so cap failed attempts per account.
			const attempts = this._giftCodeAttempts.get(userInfo.user_id) ?? 0;
			if (attempts >= UserController.GIFT_CODE_MAX_ATTEMPTS) {
				response.header("Content-Type", "application/json");
				response.status(429);
				response.send(
					JSON.stringify({
						success: false,
						error: "Too many attempts, try again later",
						errorCode: "TOO_MANY_ATTEMPTS",
					}),
				);
				return;
			}

			const body = request.body as { code?: unknown };
			const code = typeof body?.code == "string" ? body.code.trim().toLowerCase() : "";
			// Last 3 chars bind the code to the user it was displayed to
			const baseCode = code.slice(0, -3);
			const suffix = code.slice(-3);
			if (baseCode && suffix === Utils.getGiftCodeSuffix(baseCode, userInfo.user_id)) {
				codeValid = Config.USE_PREMIUM_CREDITS(baseCode);
			} else {
				// Wrong suffix, don't tell if the base code is valid
				codeValid = null;
			}
			if (codeValid !== true) {
				this._giftCodeAttempts.set(userInfo.user_id, attempts + 1);
			}
			if (codeValid) {
				super.giftPremium(userInfo.user_id);
				try {
					Utils.sendDashboardNotification(
						"Gift code redeemed",
						userInfo.login + " got premium membership with code " + code,
						undefined,
						"success",
					);
				} catch (_) {
					Logger.error("Unable to send alert for premium code usage.");
				}
			}
		}

		const result =
			codeValid === true ? "success" : codeValid === false ? "empty_credits" : "invalid_code";
		response.header("Content-Type", "application/json");
		response.status(200);
		response.send(
			JSON.stringify({ success: true, result, alreadyPremium: alreadyLifetimePremium }),
		);
	}

	/**
	 * Delete a user's data
	 */
	private async deleteUserData(request: FastifyRequest, response: FastifyReply) {
		const userInfo = await super.twitchUserGuard(request, response);
		if (userInfo == false) return;
		const uid = userInfo.user_id;

		// Stop using another account's data, their data are left untouched
		const owner = super.getSharedUID(uid);
		if (owner !== uid) super.disableUserDataSharing(uid, owner, false);

		// Accounts using this user's data keep a copy of them
		const receivers = super.getDataSharingGroup(uid).filter((v) => v !== uid);
		for (const receiver of receivers) {
			super.disableUserDataSharing(receiver, uid);
			this._lastUserDataVersion.delete(receiver);
		}

		// Delete user's data
		const userFilePath = Config.USER_DATA_PATH + userInfo.user_id + ".json";
		try {
			await fs.promises.rm(userFilePath);
			Logger.info("❌ User " + userInfo.login + " requested to delete their personal data.");
		} catch (error) {
			Logger.error("Failed to delete user data for " + userInfo.login, error + "");
		}

		// Also clear from version cache
		this._lastUserDataVersion.delete(userInfo.user_id);

		response.header("Content-Type", "application/json");
		response.status(200);
		response.send(JSON.stringify({ success: true }));
	}

	/**
	 * Get users list
	 */
	private async getAllUsers(request: FastifyRequest, response: FastifyReply) {
		if (!(await this.adminGuard(request, response))) return;

		const files = await fs.promises.readdir(Config.USER_DATA_PATH);
		const list = files.filter(
			(v) =>
				v.indexOf("_cleanup") == -1 &&
				v != ".git" &&
				v.indexOf("_errors") == -1 &&
				!v.endsWith(".tmp"),
		);

		// Get file stats in parallel (batched to avoid overwhelming the system)
		const entries = await Utils.mapLimit(list, 30, async (v) => {
			try {
				const stats = await fs.promises.stat(Config.USER_DATA_PATH + v);
				return {
					id: v.replace(".json", ""),
					date: stats.mtime.getTime(),
				};
			} catch {
				return null;
			}
		});
		const users = entries.filter((u): u is { id: string; date: number } => u !== null);

		response.header("Content-Type", "application/json");
		response.status(200);
		response.send(JSON.stringify({ success: true, users }));
	}

	/**
	 * Unlinks a user data sharing
	 *
	 * @param {*} request
	 * @param {*} response
	 */
	private async deleteDataShare(request: FastifyRequest, response: FastifyReply) {
		const user = await super.twitchUserGuard(request, response);
		if (!user) return;

		const params: any = request.query;
		const uid = params.uid;
		super.disableUserDataSharing(uid, user.user_id);
		super.disableUserDataSharing(user.user_id, uid);
		this._lastUserDataVersion.delete(uid);
		this._lastUserDataVersion.delete(user.user_id);

		response.header("Content-Type", "application/json");
		response.status(200);
		response.send(
			JSON.stringify({ success: true, users: this.getDataSharingList(user.user_id) }),
		);
	}

	/**
	 * Get a settings presets
	 */
	private async getSettingsPresets(request: FastifyRequest, response: FastifyReply) {
		if (!(await this.twitchUserGuard(request, response))) return;

		const params = request.query as { name: string };
		if (!params.name || typeof params.name !== "string" || params.name.trim().length === 0) {
			response.header("Content-Type", "application/json");
			response.status(400);
			response.send(
				JSON.stringify({
					success: false,
					error: "Invalid name or data",
					errorCode: "INVALID_NAME_OR_DATA",
				}),
			);
			return;
		}

		const folder = Config.SETTINGS_PRESETS_FOLDER;
		await fs.promises.mkdir(folder, { recursive: true });

		const normalizedName = params.name
			.toLowerCase()
			// Avoid navigating to parent/child folder. This is also filtered by next regex
			// but better being extra safe here in case next regex is updated at some point
			.replace(/[/\\.]/g, "")
			// Only keep alpha numeric, dash and underscore chars
			.replace(/[^a-z0-9_-]/gi, "_");
		const parts = normalizedName.split("_");
		const userId = parts.pop() || "";
		const presetName = parts.join("_");

		// Validate userId to prevent path traversal
		if (!/^[0-9]+$/.test(userId)) {
			response.header("Content-Type", "application/json");
			response.status(400);
			response.send(
				JSON.stringify({
					success: false,
					error: "Invalid preset name format",
					errorCode: "INVALID_NAME_FORMAT",
				}),
			);
			return;
		}

		const filePath = path.join(folder, userId, presetName + ".json");
		try {
			const json = await Utils.readFileAsync(filePath, "utf8");
			response.header("Content-Type", "application/json");
			response.status(200);
			response.send(JSON.stringify({ success: true, data: JSON.parse(json) }));
		} catch {
			response.header("Content-Type", "application/json");
			response.status(404);
			response.send(
				JSON.stringify({
					success: false,
					error: "Preset not found",
					errorCode: "NOT_FOUND",
				}),
			);
		}
	}

	/**
	 * Creates settings presets
	 */
	private async postSettingsPresets(request: FastifyRequest, response: FastifyReply) {
		const user = await this.twitchUserGuard(request, response);
		if (!user) return;
		const flagsMap = await this.readCachedJsonFile<{ [key: string]: string[] }>(
			Config.FEATURE_FLAGS_PATH,
			{},
		);
		const flags = await Utils.getUserFeatureFlags(user.user_id, flagsMap);
		const exportAllowed = flags.includes("export_configs");
		if (!exportAllowed) {
			response.header("Content-Type", "application/json");
			response.status(403);
			response.send(
				JSON.stringify({
					success: false,
					error: "User is not allowed to export settings",
					errorCode: "USER_NOT_ALLOWED",
				}),
			);
			return;
		}

		const params: any = request.body;
		if (
			!params.name ||
			typeof params.name !== "string" ||
			params.name.trim().length === 0 ||
			(!params.encrypted && !params.data)
		) {
			response.header("Content-Type", "application/json");
			response.status(400);
			response.send(
				JSON.stringify({
					success: false,
					error: "Invalid name or data",
					errorCode: "INVALID_NAME_OR_DATA",
				}),
			);
			return;
		}

		const folder = path.join(Config.SETTINGS_PRESETS_FOLDER, user.user_id);
		await fs.promises.mkdir(folder, { recursive: true });

		const content = params.data
			? JSON.stringify({ authorId: user.user_id, data: params.data })
			: JSON.stringify({ authorId: user.user_id, data: params.encrypted });
		const fileName = params.name
			.toLowerCase()
			// Avoid navigating to parent/child folder. This is also filtered by next regex
			// but better being extra safe here in case next regex is updated at some point
			.replace(/[/\\.]/g, "")
			// Only keep alpha numeric, dash and underscore chars
			.replace(/[^a-z0-9_-]/gi, "_")
			// Limit topo 20 chars long
			.substring(0, 20);
		await Utils.writeFileAtomic(path.join(folder, fileName + ".json"), content);

		response.header("Content-Type", "application/json");
		response.status(200);
		response.send(JSON.stringify({ success: true, fileName: fileName + "_" + user.user_id }));
	}

	/**
	 * Encrypts given body and return it
	 */
	private async encryptData(request: FastifyRequest, response: FastifyReply) {
		const user = await this.twitchUserGuard(request, response);
		if (!user) return;
		const data = request.body;
		if (typeof data !== "string") {
			response.header("Content-Type", "application/json");
			response.status(400);
			response.send(
				JSON.stringify({
					success: false,
					error: "Body must be a string",
					errorCode: "INVALID_BODY",
				}),
			);
			return;
		}
		response.header("Content-Type", "application/json");
		response.status(200);
		response.send(JSON.stringify({ success: true, data: Utils.encrypt(data) }));
	}

	/**
	 * Decrypts given body and return it
	 */
	private async decryptData(request: FastifyRequest, response: FastifyReply) {
		const user = await this.adminGuard(request, response);
		if (!user) return;
		const data = request.body as string;
		response.header("Content-Type", "application/json");
		response.status(200);
		response.send(JSON.stringify({ success: true, data: Utils.decrypt(data) }));
	}
}
