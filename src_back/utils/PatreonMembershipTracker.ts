import Config from "./Config.js";
import Logger from "./Logger.js";
import Utils from "./Utils.js";

/**
 * Detects new subscriptions, resubscriptions and tier changes from the raw events
 * sent by Patreon webhooks.
 *
 * Patreon is quite shit and provides no easy known way of tracking these events.
 * - "members:create" is only sent the very first time someone joins. When coming
 *   back after stopping their subscription they only get "members:update" events
 * - "members:pledge:create" is not always sent on resub, sometimes it's
 *   "members:pledge:update" instead (when coming from a free membership)
 * - "members:pledge:update" is also sent when nothing changed, and is not sent
 *   when a downgrade is actually applied (on next renewal)
 *
 * So we remember the last known state of every member and compare it with the
 * new one once their payment is confirmed.
 * State is persisted because a downgrade is only visible weeks after the
 * previous event.
 */
export default class PatreonMembershipTracker {
	/**
	 * If a member we know nothing about subscribed less than this duration after joining,
	 * consider them as a new member
	 */
	private static NEW_MEMBER_MAX_DURATION = 20 * 24 * 60 * 60 * 1000;
	private static SAVE_DELAY = 5000;

	private states: Record<string, MemberState> = {};
	private loadPromise: Promise<void> | null = null;
	private saveTimeout: NodeJS.Timeout | null = null;

	/**
	 * Reload states from disk.
	 */
	public load(): Promise<void> {
		if (!this.loadPromise) this.loadPromise = this.loadStates();
		return this.loadPromise;
	}

	/**
	 * Called when patreon sends an event on webhook
	 * @returns what changed if streamer should be notified. Or null.
	 */
	public processEvent(
		event: string,
		message: PatreonMemberEvent,
	): PatreonMembershipChange | null {
		const memberId = message.data.id;

		if (event === "members:delete") {
			if (this.states[memberId]) {
				delete this.states[memberId];
				this.scheduleSave();
			}
			return null;
		}

		const attributes = message.data.attributes;
		const prevState = this.states[memberId];
		const state: MemberState = { ...prevState };
		const tier = this.getHighestPaidTier(message);
		let change: PatreonMembershipChange | null = null;

		if (event === "members:create") state.pending = "new";

		if (
			attributes.patron_status === "former_patron" &&
			attributes.campaign_lifetime_support_cents > 0
		) {
			// user ended their subscription, forget about them
			if (attributes.last_charge_status?.toLowerCase() !== "pending") {
				if (prevState) {
					delete this.states[memberId];
					this.scheduleSave();
				}
				return null;
			}
			state.pending = "resub";
		}

		if (attributes.patron_status === "active_patron") {
			if (
				event === "members:update" &&
				attributes.last_charge_status?.toLowerCase() === "paid"
			) {
				const membershipDuration = Math.abs(
					new Date(attributes.pledge_relationship_start).getTime() -
						new Date(attributes.last_charge_date).getTime(),
				);
				if (state.pending) {
					change = { type: state.pending, tier };
				} else if (state.tier && tier && state.tier.id !== tier.id) {
					change = { type: "tier_change", tier, previousTier: state.tier };
				} else if (
					!state.paid &&
					membershipDuration < PatreonMembershipTracker.NEW_MEMBER_MAX_DURATION
				) {
					change = { type: "new", tier };
				}
				delete state.pending;
				state.paid = true;
				if (tier) state.tier = this.toStoredTier(tier);
			} else if (!state.tier && tier) {
				// payment not confirmed yet. On upgrade the first event still contains the
				// old tier, use it as a reference if we knew nothing about that member
				state.tier = this.toStoredTier(tier);
			}
		}

		if (JSON.stringify(state) !== JSON.stringify(prevState ?? {})) {
			this.states[memberId] = state;
			this.scheduleSave();
		}
		return change;
	}

	/**
	 * After an upgrade, member is entitled to both the old and new tiers until
	 * next renewal. Only keep the most expensive one.
	 */
	private getHighestPaidTier(message: PatreonMemberEvent): PatreonTierInfo | undefined {
		const ids = (message.data.relationships.currently_entitled_tiers?.data ?? []).map(
			(v) => v.id,
		);
		const tier = (message.included ?? [])
			.filter(
				(v) =>
					v.type === "tier" && ids.includes(v.id) && (v.attributes.amount_cents ?? 0) > 0,
			)
			.sort((a, b) => b.attributes.amount_cents! - a.attributes.amount_cents!)[0];
		if (!tier) return undefined;
		return {
			id: tier.id,
			amount: tier.attributes.amount_cents! / 100,
			title: tier.attributes.title || "",
			description: tier.attributes.description || "",
		};
	}

	/**
	 * only keep required info (descriptions are shit long html useless stuff)
	 */
	private toStoredTier({ id, amount, title }: PatreonTierInfo): StoredTier {
		return { id, amount, title };
	}

	/**
	 * Do load states from disk
	 */
	private async loadStates(): Promise<void> {
		try {
			this.states = JSON.parse(
				(await Utils.readFileAsync(Config.patreonMembershipStates, "utf-8")) || "{}",
			) as Record<string, MemberState>;
		} catch (error) {
			//No file yet is the normal state of a fresh install
			if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
				Logger.error("[PATREON][USER] Couldn't load membership states, starting empty");
				console.log(error);
			}
		}
	}

	/**
	 * Patreon sends events by bursts, group writes
	 */
	private scheduleSave(): void {
		if (this.saveTimeout) return;
		this.saveTimeout = setTimeout(() => {
			this.saveTimeout = null;
			Utils.writeFileAtomic(
				Config.patreonMembershipStates,
				JSON.stringify(this.states),
			).catch((error) => {
				Logger.error("[PATREON][USER] Couldn't save membership states");
				console.log(error);
			});
		}, PatreonMembershipTracker.SAVE_DELAY);
	}
}

interface MemberState {
	/**
	 * Event to notify once the payment is confirmed
	 */
	pending?: "new" | "resub";
	/**
	 * true once we've seen a confirmed payment
	 */
	paid?: boolean;
	/**
	 * Last known paid tier
	 */
	tier?: StoredTier;
}

type StoredTier = Omit<PatreonTierInfo, "description">;

export interface PatreonTierInfo {
	id: string;
	amount: number;
	title: string;
	description: string;
}

export type PatreonMembershipChange =
	| {
			type: "new" | "resub";
			/**
			 * Undefined for custom pledges not attached to any tier
			 */
			tier?: PatreonTierInfo;
	  }
	| { type: "tier_change"; tier: PatreonTierInfo; previousTier: StoredTier };

/**
 * Subset of the webhook's data necessary to track memberships
 */
export interface PatreonMemberEvent {
	data: {
		id: string;
		attributes: {
			campaign_lifetime_support_cents: number;
			last_charge_date: string;
			last_charge_status: string | null;
			patron_status: string | null;
			pledge_relationship_start: string;
		};
		relationships: {
			currently_entitled_tiers?: { data: { id: string }[] };
		};
	};
	included?: {
		id: string;
		type: string;
		attributes: { amount_cents?: number; title?: string; description?: string };
	}[];
}
