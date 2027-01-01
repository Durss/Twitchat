import { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import jwt from "jsonwebtoken";
import Utils from "../utils/Utils.js";
import AbstractController from "./AbstractController.js";
import Logger from "../utils/Logger.js";
import MaintenanceController from "./MaintenanceController.js";

interface SSERegisterToken {
	uid: string;
	jti: string;
	iat?: number;
	exp?: number;
}

// Type augmentation for FastifyReply to include 'sse' method
declare module "fastify" {
	interface FastifyReply {
		sse(payload: { id: string; data: string }): void;
	}
}

/**
 * Created : 23/02/2024
 */
export default class SSEController extends AbstractController {
	private static uidToResponse: {
		[uid: string]: {
			pingTimeout?: NodeJS.Timeout;
			connection: FastifyReply;
			isMainApp: boolean;
		}[];
	} = {};

	// Single-use JTIs minted by /api/sse/auth and consumed by /api/sse/register.
	// Each entry self-expires when the JWT does (60s after mint).
	private static usedSseJtis: Map<string, NodeJS.Timeout> = new Map();
	private static readonly SSE_TOKEN_TTL_SECONDS = 60;
	private static readonly MAX_SSE_CONNECTIONS_PER_USER = 20;

	constructor(public server: FastifyInstance) {
		super();
	}

	/********************
	 * GETTER / SETTERS *
	 ********************/

	/******************
	 * PUBLIC METHODS *
	 ******************/
	public initialize(): void {
		//Clients must connect while locked so they're told to leave
		this.server.post(
			"/api/sse/auth",
			MaintenanceController.ROUTE_ALLOWED,
			async (request, response) => await this.postSseAuth(request, response),
		);
		this.server.get(
			"/api/sse/register",
			MaintenanceController.ROUTE_ALLOWED,
			async (request, response) => await this.postRegisterSSE(request, response),
		);

		// Broadcast an event to all connected peers before server restarts.
		// This tells clients not to reconnect right away
		async function exitHandler(
			options: { cleanup?: boolean; exit?: boolean },
			exitCode?: number,
		) {
			//Stagger users so they don't all reconnect on the same tick
			SSEController.broadcast("SERVER_UPDATE", (_uid, index) => ({
				delay: 5000 + index * 50,
			}));

			await Utils.promisedTimeout(3000);
			if (options.cleanup) console.log("clean");
			if (exitCode || exitCode === 0) console.log(exitCode);
			if (options.exit) process.exit();
		}

		// do something when app is closing
		process.on("exit", exitHandler.bind(null, { cleanup: true }));

		// catches ctrl+c event
		process.on("SIGINT", exitHandler.bind(null, { exit: true }));

		// catches "kill pid" (for example: nodemon restart)
		process.on("SIGUSR1", exitHandler.bind(null, { exit: true }));

		process.on("SIGUSR2", exitHandler.bind(null, { exit: true }));

		// catches PM2 stop/restart events
		process.on("SIGTERM", exitHandler.bind(null, { exit: true }));

		// PM2 on windows sends a message before shutdown
		process.on("message", function (msg) {
			if (msg == "shutdown") {
				void exitHandler({}, 0);
			}
		});
	}

	/**
	 * Push an event to the given user with the given data
	 * @param uid
	 * @param data
	 * @returns
	 */
	public static sendToUser(uid: string, code: keyof typeof SSECode, data?: unknown): boolean {
		const responses = this.uidToResponse[uid];
		if (!responses) return false;
		responses.forEach((params) => {
			this.schedulePing(params);
			params.connection.sse({
				id: Utils.getUUID(),
				data: JSON.stringify({ success: true, code, data }),
			});
		});
		return true;
	}

	/**
	 * Push an event to every connected user
	 * @param code
	 * @param getData builds the payload sent to each user
	 */
	public static broadcast(
		code: keyof typeof SSECode,
		getData?: (uid: string, index: number) => unknown,
	): void {
		const uids = Object.keys(this.uidToResponse);
		uids.forEach((uid, index) => this.sendToUser(uid, code, getData?.(uid, index)));
		Logger.info("Sent " + code + " to", uids.length.toString(), "users");
	}

	/**
	 * Get the number of active SSE connections for given user ID
	 * @param uid
	 * @returns
	 */
	public static countUserConnexions(uid: string): number {
		return this.uidToResponse[uid]
			? this.uidToResponse[uid].filter((v) => v.isMainApp).length
			: 0;
	}

	/**
	 * Get connected user IDs
	 * @returns
	 */
	public static connectedUserIDs(): string[] {
		return Object.keys(this.uidToResponse);
	}

	/*******************
	 * PRIVATE METHODS *
	 *******************/
	/**
	 * Exchange a Twitch token (sent via Authorization header) for a short-lived
	 * single-use JWT that can be put in the EventSource URL.
	 * This avoids sending twitch's access_token as URL parameter which would
	 * leak it.
	 */
	private async postSseAuth(request: FastifyRequest, response: FastifyReply): Promise<void> {
		const userInfo = await super.twitchUserGuard(request, response);
		if (userInfo === false) return;

		const jti = Utils.getUUID();
		const token = jwt.sign(
			{ uid: userInfo.user_id, jti } satisfies SSERegisterToken,
			Utils.derivedSecret("sse_register"),
			{ algorithm: "HS256", expiresIn: SSEController.SSE_TOKEN_TTL_SECONDS },
		);

		response
			.header("Content-Type", "application/json")
			.status(200)
			.send(JSON.stringify({ success: true, token }));
	}

	/**
	 * Init an SSE connection
	 *
	 * @param request
	 * @param response
	 * @returns
	 */
	private async postRegisterSSE(request: FastifyRequest, response: FastifyReply): Promise<void> {
		const queryParams = request.query as { token: string; mainApp?: string };

		//Authenticate BEFORE opening the stream
		let payload: SSERegisterToken | null = null;
		try {
			payload = jwt.verify(queryParams.token, Utils.derivedSecret("sse_register"), {
				algorithms: ["HS256"],
			}) as SSERegisterToken;
		} catch {
			return this.rejectConnection(response);
		}

		if (
			!payload ||
			!payload.uid ||
			!payload.jti ||
			SSEController.usedSseJtis.has(payload.jti)
		) {
			return this.rejectConnection(response);
		}

		response.sse({
			id: "connecting",
			data: JSON.stringify({ success: true, code: SSECode.CONNECTING }),
		});

		// tell client if a maintenance is ongoing or coming
		const maintenance = MaintenanceController.maintenanceStatus;
		if (maintenance.state != "off") {
			response.sse({
				id: "maintenance",
				data: JSON.stringify({
					success: true,
					code: SSECode.MAINTENANCE,
					data: maintenance,
				}),
			});
		}

		// Burn the JTI so the same token can't be reused. Auto-cleanup once the
		// JWT would have expired anyway.
		const cleanup = setTimeout(
			() => SSEController.usedSseJtis.delete(payload!.jti),
			SSEController.SSE_TOKEN_TTL_SECONDS * 1000,
		);
		SSEController.usedSseJtis.set(payload.jti, cleanup);

		const uid = payload.uid;
		if (!SSEController.uidToResponse[uid]) SSEController.uidToResponse[uid] = [];

		// limit the number of per-user connections. Drop oldest if creating a new one
		const connections = SSEController.uidToResponse[uid]!;
		if (connections.length >= SSEController.MAX_SSE_CONNECTIONS_PER_USER) {
			Logger.info(
				`User ${payload.uid} has ${connections.length} active SSE connexions. Killing oldest one...`,
			);
		}
		while (connections.length >= SSEController.MAX_SSE_CONNECTIONS_PER_USER) {
			const oldest = connections.shift();
			if (!oldest) break;
			clearTimeout(oldest.pingTimeout);
			this.endStream(oldest.connection);
		}

		const params: (typeof SSEController.uidToResponse)["string"][number] = {
			connection: response,
			isMainApp: !!queryParams.mainApp,
		};
		connections.push(params);
		SSEController.schedulePing(params);

		request.socket.on("close", () => this.closeConnection(uid, response));
		request.socket.on("connectionAttemptFailed", () => this.closeConnection(uid, response));
		request.socket.on("connectionAttemptTimeout", () => this.closeConnection(uid, response));
		request.socket.on("timeout", () => this.closeConnection(uid, response));
		request.socket.on("end", () => this.closeConnection(uid, response));

		response.sse({
			id: "connect",
			data: JSON.stringify({ success: true, code: SSECode.CONNECTED }),
		});
	}

	/**
	 * Refuses an SSE handshake.
	 * Sending AUTHENTICATION_FAILED stops client auto reconnect
	 */
	private rejectConnection(response: FastifyReply): void {
		response.sse({
			id: "error",
			data: JSON.stringify({ success: true, code: SSECode.AUTHENTICATION_FAILED }),
		});
		this.endStream(response);
	}

	/**
	 * Ends an SSE stream, releasing the underlying socket.
	 */
	private endStream(response: FastifyReply): void {
		try {
			response.sseContext?.source.end();
		} catch (_error) {
			//Already closed
		}
	}

	private closeConnection(uid: string, response: FastifyReply): void {
		const connexions = SSEController.uidToResponse[uid];
		if (!connexions) return;
		for (let i = 0; i < connexions.length; i++) {
			const params = connexions[i]!;
			if (params.connection == response) {
				//Stop ping
				clearTimeout(params.pingTimeout);
				connexions.splice(i, 1);
				i--;
			}
		}
		if (connexions.length === 0) {
			delete SSEController.uidToResponse[uid];
		}
	}

	/**
	 * Schedules a ping 90s after last event.
	 * This is necessary if app is behind cloudflare as CF kills innactive
	 * connections after 100s.
	 * Sending a ping tells them connection is still active
	 * @param params
	 */
	private static schedulePing(
		params: (typeof SSEController.uidToResponse)["string"][number],
	): void {
		if (params.pingTimeout) {
			clearTimeout(params.pingTimeout);
		}
		params.pingTimeout = setTimeout(() => {
			params.connection.sse({
				id: "ping",
				data: JSON.stringify({ success: true, code: SSECode.PING }),
			});
			// Reschedule for next ping
			SSEController.schedulePing(params);
		}, 90000);
	}
}

export const SSECode = {
	PING: "PING",
	CONNECTED: "CONNECTED",
	CONNECTING: "CONNECTING",
	KO_FI_EVENT: "KO_FI_EVENT",
	KO_FI_DELETE_WEBHOOK: "KO_FI_DELETE_WEBHOOK",
	KO_FI_FAILED_WEBHOOK: "KO_FI_FAILED_WEBHOOK",
	NOTIFICATION: "NOTIFICATION",
	TRIGGER_SLASH_COMMAND: "TRIGGER_SLASH_COMMAND",
	AUTHENTICATION_FAILED: "AUTHENTICATION_FAILED",
	BINGO_GRID_BINGO_COUNT: "BINGO_GRID_BINGO_COUNT",
	BINGO_GRID_UPDATE: "BINGO_GRID_UPDATE",
	BINGO_GRID_UNTICK_ALL: "BINGO_GRID_UNTICK_ALL",
	BINGO_GRID_MODERATOR_TICK: "BINGO_GRID_MODERATOR_TICK",
	BINGO_GRID_SHARE_INVITE: "BINGO_GRID_SHARE_INVITE",
	BINGO_GRID_SHARE_ACCEPTED: "BINGO_GRID_SHARE_ACCEPTED",
	BINGO_GRID_SHARE_REVOKED: "BINGO_GRID_SHARE_REVOKED",
	SHARED_MOD_INFO_REQUEST: "SHARED_MOD_INFO_REQUEST",
	QNA_STATE: "QNA_STATE",
	QNA_ACTION: "QNA_ACTION",
	LABELS_UPDATE: "LABELS_UPDATE",
	SPOIL_MESSAGE: "SPOIL_MESSAGE",
	TILTIFY_EVENT: "TILTIFY_EVENT",
	PATREON_MEMBER_CREATE: "PATREON_MEMBER_CREATE",
	PATREON_MEMBER_RESUB: "PATREON_MEMBER_RESUB",
	PATREON_MEMBER_TIER_CHANGE: "PATREON_MEMBER_TIER_CHANGE",
	PRIVATE_MOD_MESSAGE: "PRIVATE_MOD_MESSAGE",
	SERVER_UPDATE: "SERVER_UPDATE",
	PRIVATE_MOD_MESSAGE_ANSWER: "PRIVATE_MOD_MESSAGE_ANSWER",
	TWITCHEXT_CLICK: "TWITCHEXT_CLICK",
	TWITCHEXT_KEYS: "TWITCHEXT_KEYS",
	TWITCHEXT_QUIZ_ANSWER: "TWITCHEXT_QUIZ_ANSWER",
	REMOTE_ACTION: "REMOTE_ACTION",
	FEATURE_FLAGS_UPDATE: "FEATURE_FLAGS_UPDATE",
	MAINTENANCE: "MAINTENANCE",
} as const;
