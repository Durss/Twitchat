import type { StoreActions, StoreGetters } from "@/types/pinia-helpers";
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import PublicAPI from "@/utils/PublicAPI";
import TriggerActionHandler from "@/utils/triggers/TriggerActionHandler";
import TwitchUtils from "@/utils/twitch/TwitchUtils";
import YoutubeHelper from "@/utils/youtube/YoutubeHelper";
import { acceptHMRUpdate, defineStore } from "pinia";
import DataStore from "../DataStore";
import StoreProxy, { type IPollActions, type IPollGetters, type IPollState } from "../StoreProxy";

/**
 * IDs of the polls that ended.
 */
const endedPollIds = new Set<string>();
let isFirstPopulate = true;

/**
 * Broadcast all the currently running overlays to public API
 */
function broadcastPolls(polls: TwitchatDataTypes.MessagePollData[]): void {
	PublicAPI.instance.broadcast("ON_POLL_PROGRESS", polls.length > 0 ? { polls } : undefined);
}

export const storePoll = defineStore("poll", {
	state: (): IPollState => ({
		activePolls: [],
		overlayParams: {
			showTitle: true,
			listMode: true,
			listModeOnlyMore2: true,
			showLabels: true,
			showVotes: false,
			showPercent: false,
			showTimer: true,
			placement: "bl",
			resultDuration_s: 5,
			showOnlyResult: false,
		},
	}),

	getters: {} satisfies StoreGetters<IPollGetters, IPollState>,

	actions: {
		populateData(params?: PollOverlayParamStoreData): void {
			if (isFirstPopulate) {
				isFirstPopulate = false;
				/**
				 * Called when poll overlay request for its configs
				 */
				PublicAPI.instance.addEventListener("GET_POLLS_OVERLAY_CONFIGS", () => {
					this.broadcastState();
				});
			}

			if (!params) {
				//Init poll overlay params
				const pollParams = DataStore.get(DataStore.POLL_OVERLAY_PARAMS);
				if (pollParams) {
					params = JSON.parse(pollParams);
				}
			}
			if (!params) return;
			this.overlayParams.showTitle = params.showTitle !== false;
			this.overlayParams.listMode = params.listMode !== false;
			this.overlayParams.listModeOnlyMore2 = params.listModeOnlyMore2 !== false;
			this.overlayParams.showLabels = params.showLabels !== false;
			this.overlayParams.showVotes = params.showVotes !== false;
			this.overlayParams.showPercent = params.showPercent !== false;
			this.overlayParams.showTimer = params.showTimer !== false;
			this.overlayParams.showOnlyResult = params.showOnlyResult !== false;
			this.overlayParams.resultDuration_s = params.resultDuration_s || 5;
			this.overlayParams.placement = params.placement || "bl";
		},

		updatePoll(data: TwitchatDataTypes.MessagePollData, postOnChat?: boolean) {
			if (endedPollIds.has(data.id)) return;
			const index = this.activePolls.findIndex((v) => v.id === data.id);
			//Executes the start poll trigger if that poll wasn't running yet
			if (index == -1) {
				data.isStart = true;
				TriggerActionHandler.instance.execute(data);
			} else {
				data.isStart = false;
			}
			if (postOnChat) {
				void StoreProxy.chat.addMessage(data);
			}

			if (index == -1) this.activePolls.push(data);
			else this.activePolls.splice(index, 1, data);

			broadcastPolls(this.activePolls);
			PublicAPI.instance.broadcastGlobalStates();
		},

		removePoll(pollId: string) {
			const index = this.activePolls.findIndex((v) => v.id === pollId);
			if (index == -1) return;
			endedPollIds.add(pollId);
			this.activePolls.splice(index, 1);
			//The overlay shows the result of the polls missing from the list
			broadcastPolls(this.activePolls);
			PublicAPI.instance.broadcastGlobalStates();
		},

		canEndPoll(poll: TwitchatDataTypes.MessagePollData): boolean {
			if (poll.isFake) return false;
			switch (poll.platform) {
				case "twitch":
					return StoreProxy.auth.isModerator(poll.channel_id);
				case "youtube":
					return poll.channel_id === StoreProxy.auth.youtube?.user.id;
			}
			return false;
		},

		async endPoll(poll: TwitchatDataTypes.MessagePollData): Promise<void> {
			switch (poll.platform) {
				case "twitch": {
					await TwitchUtils.endPoll(poll.id, poll.channel_id);
					break;
				}
				case "youtube": {
					await YoutubeHelper.instance.endPoll(poll.id);
					break;
				}
			}
		},

		setOverlayParams(params: PollOverlayParamStoreData): void {
			this.populateData(params);
			DataStore.set(DataStore.POLL_OVERLAY_PARAMS, this.overlayParams);
			PublicAPI.instance.broadcast("ON_POLL_OVERLAY_CONFIGS", {
				parameters: this.overlayParams,
			});
		},

		broadcastState(): void {
			if (this.activePolls.length > 0) broadcastPolls(this.activePolls);
			PublicAPI.instance.broadcast("ON_POLL_OVERLAY_CONFIGS", {
				parameters: this.overlayParams,
			});
			PublicAPI.instance.broadcastGlobalStates();
		},
	} satisfies StoreActions<"poll", IPollState, IPollGetters, IPollActions>,
});

if (import.meta.hot) {
	import.meta.hot.accept(acceptHMRUpdate(storePoll, import.meta.hot));
}

export interface PollOverlayParamStoreData {
	/**
	 * Display choices as a list ?
	 * Otherwise display them all in a single line
	 */
	listMode: boolean;
	/**
	 * Display choices as a list only if there is more than 2 choices
	 */
	listModeOnlyMore2: boolean;
	/**
	 * Show poll's title ?
	 */
	showTitle: boolean;
	/**
	 * Show entries title ?
	 */
	showLabels: boolean;
	/**
	 * Show vote counts ?
	 */
	showVotes: boolean;
	/**
	 * Show vote percentages ?
	 */
	showPercent: boolean;
	/**
	 * Show remaining time ?
	 */
	showTimer: boolean;
	/**
	 * Only show results of the poll ?
	 * Otherwise also show poll while it's running
	 */
	showOnlyResult: boolean;
	/**
	 * Duration to show results screen (in seconds)
	 */
	resultDuration_s: number;
	/**
	 * Screen placement of the overlay
	 */
	placement: TwitchatDataTypes.ScreenPosition;
}
