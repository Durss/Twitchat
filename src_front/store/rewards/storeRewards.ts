import type { StoreActions, StoreGetters } from "@/types/pinia-helpers";
import type { TwitchDataTypes } from "@/types/twitch/TwitchDataTypes";
import Config from "@/utils/Config";
import { toast } from "@/utils/toast/toast";
import TwitchUtils from "@/utils/twitch/TwitchUtils";
import { acceptHMRUpdate, defineStore } from "pinia";
import DataStore from "../DataStore";
import type { IRewardsActions, IRewardsGetters, IRewardsState } from "../StoreProxy";
import StoreProxy from "../StoreProxy";

export const storeRewards = defineStore("rewards", {
	state: (): IRewardsState => ({
		rewardList: [],
		powerUpList: [],
		jumpscareReward: {},
	}),

	getters: {} satisfies StoreGetters<IRewardsGetters, IRewardsState>,

	actions: {
		populateData(): void {
			const json = DataStore.get(DataStore.JUMPSCARE_REWARDS);
			if (json) {
				this.jumpscareReward = JSON.parse(json) as IRewardsState["jumpscareReward"];
			}
		},

		async loadRewards(): Promise<TwitchDataTypes.Reward[]> {
			try {
				this.rewardList = await TwitchUtils.getRewards(true);
			} catch (error) {
				this.rewardList = [];
				console.log(error);
				toast(StoreProxy.i18n.t("error.rewards_loading"), { type: "error" });
				return [];
			}

			//Sort by cost and name
			this.rewardList = this.rewardList.sort((a, b) => {
				if (a.cost < b.cost) return -1;
				if (a.cost > b.cost) return 1;
				if (a.title.toLowerCase() < b.title.toLowerCase()) return -1;
				if (a.title.toLowerCase() > b.title.toLowerCase()) return 1;
				return 0;
			});

			//Push "Highlight my message" reward as it's not given by the API...
			this.rewardList.unshift(Config.instance.highlightMyMessageReward);

			//Push "All rewards" item for triggers. This needs to be filtered out where unnecessary
			this.rewardList.unshift(Config.instance.allRewards);

			return this.rewardList;
		},
		async loadPowerUps(): Promise<TwitchDataTypes.CustomPowerUp[]> {
			try {
				this.powerUpList = await TwitchUtils.getCustomPowerUps();
			} catch (error) {
				this.powerUpList = [];
				console.log(error);
				toast(StoreProxy.i18n.t("error.powerups_loading"), { type: "error" });
				return [];
			}

			//Sort by cost and name
			this.powerUpList = this.powerUpList.sort((a, b) => {
				if (a.bits < b.bits) return -1;
				if (a.bits > b.bits) return 1;
				if (a.title.toLowerCase() < b.title.toLowerCase()) return -1;
				if (a.title.toLowerCase() > b.title.toLowerCase()) return 1;
				return 0;
			});

			// Add static default power ups
			// this.powerUpList.unshift(Config.instance.messageEffectPowerup);
			// this.powerUpList.unshift(Config.instance.gigantifiedEmotePowerup);
			// this.powerUpList.unshift(Config.instance.celebrationPowerup);
			this.powerUpList.unshift(Config.instance.allPowerups);

			return this.powerUpList;
		},

		setJumpscareReward(rewardId: string, enabled: boolean): void {
			//Only keep enabled entries to avoid bloating the storage
			if (enabled) this.jumpscareReward[rewardId] = true;
			else delete this.jumpscareReward[rewardId];
			this.saveData();
		},

		getRewardReferences(rewardId: string): ReturnType<IRewardsActions["getRewardReferences"]> {
			return {
				triggers: StoreProxy.triggers.findRewardReferences(rewardId),
				raffles: StoreProxy.raffle.raffleList.filter((v) => v.reward_id === rewardId),
				// only list slots where rewards are filtered
				creditsSlots: StoreProxy.endingCredits.overlayData.slots.filter(
					(v) => v.filterRewards === true && v.rewardIds?.includes(rewardId),
				),
			};
		},

		replaceRewardReferences(oldId: string, newId: string): void {
			if (!oldId || !newId || oldId === newId) return;

			// Update triggers
			StoreProxy.triggers.replaceRewardId(oldId, newId);

			// Update any running raffle
			let raffleUpdated = false;
			for (const raffle of StoreProxy.raffle.raffleList) {
				if (raffle.reward_id !== oldId) continue;
				raffle.reward_id = newId;
				raffleUpdated = true;
			}
			if (raffleUpdated) StoreProxy.raffle.saveData();

			// Update any ending credits slot that uses the reward
			let creditsUpdated = false;
			for (const slot of StoreProxy.endingCredits.overlayData.slots) {
				if (!slot.rewardIds?.includes(oldId)) continue;
				slot.rewardIds = slot.rewardIds.map((id) => (id === oldId ? newId : id));
				//Avoid duplicates if the new reward was already selected
				slot.rewardIds = slot.rewardIds.filter((id, i, arr) => arr.indexOf(id) === i);
				creditsUpdated = true;
			}
			if (creditsUpdated) void StoreProxy.endingCredits.saveParams();
		},

		getPowerUpReferences(
			powerUpId: string,
		): ReturnType<IRewardsActions["getPowerUpReferences"]> {
			return {
				// Searches any string, works for power up IDs as well
				triggers: StoreProxy.triggers.findRewardReferences(powerUpId),
				// only list slots where power ups are filtered
				creditsSlots: StoreProxy.endingCredits.overlayData.slots.filter(
					(v) => v.filterPowerUps === true && v.powerUpIds?.includes(powerUpId),
				),
			};
		},

		replacePowerUpReferences(oldId: string, newId: string): void {
			if (!oldId || !newId || oldId === newId) return;

			// Update triggers. Replaces any string, works for power up IDs as well
			StoreProxy.triggers.replaceRewardId(oldId, newId);

			// Update any ending credits slot that uses the power up
			let creditsUpdated = false;
			for (const slot of StoreProxy.endingCredits.overlayData.slots) {
				if (!slot.powerUpIds?.includes(oldId)) continue;
				slot.powerUpIds = slot.powerUpIds.map((id) => (id === oldId ? newId : id));
				//Avoid duplicates if the new power up was already selected
				slot.powerUpIds = slot.powerUpIds.filter((id, i, arr) => arr.indexOf(id) === i);
				creditsUpdated = true;
			}
			if (creditsUpdated) void StoreProxy.endingCredits.saveParams();
		},

		saveData(): void {
			DataStore.set(DataStore.JUMPSCARE_REWARDS, this.jumpscareReward);
		},
	} satisfies StoreActions<"rewards", IRewardsState, IRewardsGetters, IRewardsActions>,
});

if (import.meta.hot) {
	import.meta.hot.accept(acceptHMRUpdate(storeRewards, import.meta.hot));
}
