import type { StoreActions } from "@/types/pinia-helpers";
import { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import ApiHelper from "@/utils/ApiHelper";
import Config from "@/utils/Config";
import SSEHelper from "@/utils/SSEHelper";
import Utils from "@/utils/Utils";
import { acceptHMRUpdate, defineStore } from "pinia";
import type { IPatreonActions, IPatreonGetters, IPatreonState } from "../StoreProxy";
import StoreProxy from "../StoreProxy";
import { toast } from "@/utils/toast/toast";

let refreshTimeout: number = 0;
let lastMemberListLoad = 0;
let loadingPromise: Promise<void> | null = null;

export const storePatreon = defineStore("patreon", {
	state: (): IPatreonState => ({
		isMember: false,
		userName: "",
		userAvatar: "",
		userUrl: "",
		connected: false,
		oauthFlowParams: null,
		memberList: [],
		activeMemberList: [],
		tierList: [],
		loadingMemberList: false,
	}),

	actions: {
		async populateData(): Promise<void> {
			const getBaseMessage = () => ({
				channel_id: StoreProxy.auth.twitch.user.id,
				date: Date.now(),
				id: Utils.getUUID(),
				platform: "twitch" as const,
				type: TwitchatDataTypes.TwitchatMessageType.PATREON,
			});
			const onEvent = (message: TwitchatDataTypes.MessagePatreonData) => {
				if (!StoreProxy.auth.isPremium) return;
				void StoreProxy.chat.addMessage(message);
				void this.loadMemberList();
			};

			SSEHelper.instance.addEventListener("PATREON_MEMBER_CREATE", ({ data }) => {
				if (!data) return;
				onEvent({
					...getBaseMessage(),
					eventType: "new_member",
					tier: data.tier,
					user: data.user,
				});
			});

			SSEHelper.instance.addEventListener("PATREON_MEMBER_RESUB", ({ data }) => {
				if (!data) return;
				onEvent({
					...getBaseMessage(),
					eventType: "resub",
					tier: data.tier,
					user: data.user,
				});
			});

			SSEHelper.instance.addEventListener("PATREON_MEMBER_TIER_CHANGE", ({ data }) => {
				if (!data) return;
				onEvent({
					...getBaseMessage(),
					eventType: "tier_change",
					tier: data.tier,
					previousTier: data.previousTier,
					user: data.user,
				});
			});
		},

		setPatreonAuthResult(value): void {
			this.oauthFlowParams = value;
		},

		/**
		 * Get URL to redirect to to start oAuth flow
		 * @param premiumContext
		 * @returns
		 */
		async getOAuthURL(premiumContext: boolean = false): Promise<string> {
			const { json } = await ApiHelper.call("auth/CSRFToken", "GET");
			const url = new URL("https://www.patreon.com/oauth2/authorize");
			url.searchParams.append("response_type", "code");
			url.searchParams.append("client_id", Config.instance.PATREON_CLIENT_ID);
			url.searchParams.append("redirect_uri", this.getRedirectURI(premiumContext));
			url.searchParams.append("scope", Config.instance.PATREON_SCOPES);
			url.searchParams.append("state", json.token);

			return url.href;
		},

		/**
		 * Disconnects the user
		 */
		disconnect(): void {
			void ApiHelper.call("patreon/user/disconnect", "POST", {}, false);
			this.connected = false;
			this.isMember = false;
			clearTimeout(refreshTimeout);
		},

		/**
		 * Get redirect URI
		 * @param premiumContext
		 * @returns
		 */
		getRedirectURI(premiumContext: boolean = false): string {
			const suffix = premiumContext ? "/premium" : "";
			return (
				document.location.origin +
				StoreProxy.router.resolve({ name: "patreon/auth" }).href +
				suffix
			);
		},

		/**
		 * Completes oauth flow
		 * @returns
		 */
		async completeOAuthFlow(premiumContext: boolean = false): Promise<boolean> {
			const authParams = this.oauthFlowParams;
			if (!authParams) return false;
			const { json: csrf } = await ApiHelper.call(
				"auth/CSRFToken",
				"POST",
				{ token: authParams.csrf },
				false,
			);
			if (!csrf.success) {
				toast(csrf.message || "Patreon authentication failed", { type: "error" });
			} else {
				try {
					await this.authenticate(authParams.code, premiumContext);
					this.setPatreonAuthResult(null);
					return true;
				} catch (e: unknown) {
					console.log(e);
					toast("Oops... something went wrong", { type: "error" });
				}
			}
			return false;
		},

		/**
		 * Generate an auth token from an auth code
		 * @param code
		 */
		async authenticate(code: string, premiumContext: boolean = false): Promise<void> {
			const res = await ApiHelper.call(
				"patreon/user/authenticate",
				"POST",
				{ code: code, redirect_uri: this.getRedirectURI(premiumContext) },
				false,
			);

			if (res.status == 200) {
				await this.loadMemberState();
				this.connected = true;
			}
		},

		/**
		 * Get the user's data
		 * @param background true for automatic checks the user didn't ask for.
		 * No alert is shown and the user's own campaign members aren't loaded.
		 */
		async loadMemberState(background: boolean = false): Promise<void> {
			const res = await ApiHelper.call("patreon/user/isMember", "GET");
			if (res.status != 200) {
				if (!background && res.json.errorCode == "MAX_LINKED_ACCOUNTS") {
					toast(StoreProxy.i18n.t("error.patreon_max_linked"), { type: "error" });
				}
			} else {
				this.connected = true;
				this.isMember = res.json.data?.isMember === true;
				this.userName = res.json.data?.memberName || "";
				this.userAvatar = res.json.data?.memberAvatar || "";
				this.userUrl = res.json.data?.memberUrl || "";
				//Account just got linked to an active member, user is now premium
				if (res.json.data?.linked === true && StoreProxy.auth.premiumType == "") {
					StoreProxy.auth.premiumType = "patreon";
				}
				if (StoreProxy.auth.isPremium) {
					StoreProxy.chat.cleanupDonationRelatedMessages();
				}
				if (!background) void this.loadMemberList();
			}
		},

		/**
		 * Get the user's member list
		 */
		async loadMemberList(): Promise<void> {
			// Cache data for a minute
			if (Date.now() - lastMemberListLoad < 60000) return;
			// Return pending request if any
			if (loadingPromise) return loadingPromise;
			this.loadingMemberList = true;
			loadingPromise = (async () => {
				try {
					const res = await ApiHelper.call("patreon/user/memberList", "GET");
					if (res.status == 200) {
						this.memberList = res.json.data.memberList;
						this.tierList = res.json.data.tierList;
						// const freeTier = this.tierList.find(t => t.attributes.amount_cents == 0);
						this.activeMemberList = this.memberList.filter((m) => {
							return (
								m.attributes.patron_status == "active_patron" &&
								m.attributes.currently_entitled_amount_cents > 0
							);
						});

						StoreProxy.labels.updateLabelValue(
							"PATREON_MEMBER_COUNT",
							this.activeMemberList.length,
						);
						lastMemberListLoad = Date.now();
					}
				} finally {
					this.loadingMemberList = false;
					loadingPromise = null;
				}
			})();
			return loadingPromise;
		},
	} satisfies StoreActions<"patreon", IPatreonState, IPatreonGetters, IPatreonActions>,
});

if (import.meta.hot) {
	import.meta.hot.accept(acceptHMRUpdate(storePatreon, import.meta.hot));
}

export interface IPatreonMember {
	attributes: {
		currently_entitled_amount_cents: number;
		full_name: string;
		is_follower: boolean;
		last_charge_date: string | null;
		last_charge_status:
			| "Paid"
			| "Declined"
			| "Deleted"
			| "Pending"
			| "Refunded"
			| "Fraud"
			| "Other"
			| null;
		lifetime_support_cents: number;
		patron_status: "active_patron" | "declined_patron" | "former_patron";
	};
	id: string;
	relationships: {
		currently_entitled_tiers: {
			data: {
				id: string;
				type: string;
			}[];
		};
		pledge_history: {
			data: {
				id: string;
				type: string;
			}[];
		};
	};
	type: string;
}
export interface IPatreonTier {
	attributes: {
		amount_cents: number;
		description: string;
		image_url: any;
		published: boolean;
		published_at: string;
		title: string;
	};
	id: string;
	type: string;
}
