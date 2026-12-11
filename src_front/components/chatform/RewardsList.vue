<template>
	<div class="rewardslist blured-background-window" ref="rootEl">
		<div v-if="!scopeGranted" class="scope scrollable">
			<p>{{ t("rewards.manage.scope_grant") }}</p>
			<TTButton icon="lock_fit" primary @click="grantScopes()">{{
				t("rewards.manage.scope_grantBt")
			}}</TTButton>
		</div>

		<div v-else-if="loading && !rewardToTransfer" class="loader scrollable">
			<Icon class="loader" name="loader" />
			<p>{{ t("global.loading") }}</p>
		</div>

		<div v-else-if="rewardToTransfer" class="transfer scrollable">
			<div class="head">
				<TTButton icon="back" @click="rewardToTransfer = null" class="backBt" transparent />
				<h1>
					{{
						isPowerUp(rewardToTransfer)
							? t("rewards.manage.powerup.transfer_title")
							: t("rewards.manage.transfer_title")
					}}
				</h1>
			</div>
			<RewardListTransferForm :reward="rewardToTransfer" @transferDone="loadRewards(true)" />
		</div>

		<div v-else-if="rewardToEdit" class="edit scrollable">
			<div class="head">
				<TTButton icon="back" @click="rewardToEdit = null" class="backBt" transparent />
				<h1>
					{{
						isPowerUp(rewardToEdit)
							? t("rewards.manage.powerup.edit_title")
							: t("rewards.manage.edit_title")
					}}
				</h1>
			</div>
			<RewardListEditForm
				:reward="rewardToEdit"
				:powerUp="isPowerUp(rewardToEdit)"
				@complete="onCreateComplete()"
			/>
		</div>

		<div v-else-if="createReward" class="create scrollable">
			<div class="head">
				<TTButton icon="back" @click="createReward = false" class="backBt" transparent />
				<h1>{{ t("rewards.manage.create_title") }}</h1>
			</div>
			<RewardListEditForm @complete="onCreateComplete()" />
		</div>

		<div v-else-if="createPowerUp" class="create scrollable">
			<div class="head">
				<TTButton icon="back" @click="createPowerUp = false" class="backBt" transparent />
				<h1>{{ t("rewards.manage.powerup.create_title") }}</h1>
			</div>
			<RewardListEditForm powerUp @complete="onCreateComplete()" />
		</div>

		<template v-else>
			<div class="rewards scrollable">
				<div class="tabbar">
					<TabMenu
						v-model="currentTab"
						:values="['rewards', 'powerups']"
						:icons="['channelPoints', 'bits']"
						:labels="[
							t('rewards.manage.tab_rewards', {
								COUNT: manageableRewards.length + nonManageableRewards.length,
							}),
							t('rewards.manage.tab_powerups', {
								COUNT: manageablePowerUps.length + nonManageablePowerUps.length,
							}),
						]"
						@change="onTabChange()"
					/>
					<TTButton
						class="refreshBt"
						icon="refresh"
						transparent
						@click="loadRewards(true)"
						v-tooltip="t('global.refresh')"
					/>
				</div>

				<div class="lists" ref="listsEl">
					<template v-if="currentTab == 'rewards'">
						<div class="list">
							<!-- <div class="head">
								<h1>
									<Icon name="channelPoints" /> {{ t("rewards.manage.title") }}
								</h1>
							</div> -->
							<button @click="createReward = true" class="createRewardBt">
								<Icon name="add" />
							</button>
							<RewardListItem
								v-for="r in manageableRewards"
								:key="r.id"
								:reward="r"
								manageable
								@edit="rewardToEdit = $event"
								@delete="onDeleteReward()"
							/>
						</div>

						<div class="list" v-if="nonManageableRewards.length > 0">
							<div class="head">
								<h1>
									<Icon name="channelPoints" />
									{{ t("rewards.manage.not_manageable_title") }}
								</h1>
							</div>
							<p class="subtitle">
								{{ t("rewards.manage.not_manageable_description") }}
							</p>
							<RewardListItem
								v-for="r in nonManageableRewards"
								:key="r.id"
								:reward="r"
								:manageable="false"
								@transfer="transferReward"
							/>
						</div>
					</template>

					<template v-else>
						<div class="list" v-if="isMonetized">
							<!-- <div class="head">
								<h1>
									<Icon name="bits" /> {{ t("rewards.manage.powerups_title") }}
								</h1>
							</div> -->
							<button @click="openPowerUpCreation()" class="createRewardBt">
								<Icon name="add" />
							</button>
							<RewardListItem
								v-for="p in manageablePowerUps"
								:key="p.id"
								:reward="p"
								manageable
								power-up
								@edit="rewardToEdit = $event"
								@delete="onDeleteReward()"
							/>
						</div>

						<div class="list" v-if="nonManageablePowerUps.length > 0">
							<div class="head">
								<h1>
									<Icon name="bits" />
									{{ t("rewards.manage.powerup.not_manageable_title") }}
								</h1>
							</div>
							<p class="subtitle">
								{{ t("rewards.manage.powerup.not_manageable_description") }}
							</p>
							<RewardListItem
								v-for="p in nonManageablePowerUps"
								:key="p.id"
								:reward="p"
								:manageable="false"
								power-up
								@transfer="transferReward"
							/>
						</div>
					</template>
				</div>
			</div>
		</template>
	</div>
</template>

<script setup lang="ts">
/**
 * This displays all the user's rewards.
 */
import { useCloseOnEscape } from "@/composables/useCloseOnEscape.js";
import { storeAuth as useStoreAuth } from "@/store/auth/storeAuth";
import { storeParams as useStoreParams } from "@/store/params/storeParams";
import { storeRewards as useStoreRewards } from "@/store/rewards/storeRewards";
import type { TwitchDataTypes } from "@/types/twitch/TwitchDataTypes";
import Config from "@/utils/Config";
import { TwitchScopes } from "@/utils/twitch/TwitchScopes";
import TwitchUtils from "@/utils/twitch/TwitchUtils";
import { gsap } from "gsap/gsap-core";
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import Icon from "../Icon.vue";
import TabMenu from "../TabMenu.vue";
import TTButton from "../TTButton.vue";
import RewardListEditForm from "./RewardListEditForm.vue";
import RewardListItem from "./RewardListItem.vue";
import RewardListTransferForm from "./RewardListTransferForm.vue";

const emit = defineEmits<{
	close: [];
}>();

type RewardOrPowerUp = TwitchDataTypes.Reward | TwitchDataTypes.CustomPowerUp;

const { t } = useI18n();
const storeRewards = useStoreRewards();
const storeAuth = useStoreAuth();
const rootEl = useTemplateRef("rootEl");
const listsEl = useTemplateRef("listsEl");
const storeParams = useStoreParams();

useCloseOnEscape(close);

const loading = ref(true);
const currentTab = ref<"rewards" | "powerups">(
	storeParams.currentPanel == "rewards" ? "rewards" : "powerups",
);
const createReward = ref(false);
const createPowerUp = ref(false);
const rewardToEdit = ref<RewardOrPowerUp | null>(null);
const rewardToTransfer = ref<RewardOrPowerUp | null>(null);
const nonManageableRewards = ref<TwitchDataTypes.Reward[]>([]);
const manageableRewards = ref<TwitchDataTypes.Reward[]>([]);
const nonManageablePowerUps = ref<TwitchDataTypes.CustomPowerUp[]>([]);
const manageablePowerUps = ref<TwitchDataTypes.CustomPowerUp[]>([]);

const scopeGranted = computed(() => TwitchUtils.hasScopes([TwitchScopes.MANAGE_REWARDS]));
const isMonetized = computed(
	() => storeAuth.twitch.user.is_affiliate || storeAuth.twitch.user.is_partner,
);

const clickHandler = (e: MouseEvent) => onClick(e);

onMounted(() => {
	open();
	loadRewards();

	document.addEventListener("mousedown", clickHandler);
});

onBeforeUnmount(() => {
	document.removeEventListener("mousedown", clickHandler);
});

function isPowerUp(item: RewardOrPowerUp): item is TwitchDataTypes.CustomPowerUp {
	return "bits" in item;
}

function transferReward(reward: RewardOrPowerUp): void {
	const scope = isPowerUp(reward) ? TwitchScopes.MANAGE_POWER_UPS : TwitchScopes.MANAGE_REWARDS;
	if (!TwitchUtils.requestScopes([scope])) return;

	rewardToTransfer.value = reward;
}

function openPowerUpCreation(): void {
	if (!TwitchUtils.requestScopes([TwitchScopes.MANAGE_POWER_UPS])) return;

	createPowerUp.value = true;
}

function onCreateComplete(): void {
	createReward.value = false;
	createPowerUp.value = false;
	rewardToEdit.value = null;
	loadRewards(true);
}

function onDeleteReward(): void {
	loadRewards(true);
}

/**
 * Both tabs share the same scroll container, start the new one from the top
 */
function onTabChange(): void {
	if (listsEl.value) listsEl.value.scrollTop = 0;
}

function grantScopes(): void {
	TwitchUtils.requestScopes([
		TwitchScopes.LIST_REWARDS,
		TwitchScopes.MANAGE_REWARDS,
		TwitchScopes.MANAGE_POWER_UPS,
	]);
}

async function loadRewards(forceReload: boolean = false): Promise<void> {
	loading.value = true;
	try {
		nonManageableRewards.value = await TwitchUtils.getRewards(forceReload);
		manageableRewards.value = await TwitchUtils.getRewards(forceReload, true);
		manageableRewards.value.sort((a, b) => a.cost - b.cost);
		nonManageableRewards.value = nonManageableRewards.value
			.filter((v) => manageableRewards.value.findIndex((w) => w.id == v.id) == -1)
			.sort((a, b) => a.cost - b.cost);
	} catch (e) {
		//User is probably not an affiliate
		loading.value = false;
		return;
	}

	try {
		//Filter out the fake "all power ups" entry only used by triggers
		const all = (await storeRewards.loadPowerUps()).filter(
			(v) => v.id != Config.instance.allPowerups.id,
		);
		const manageable = await TwitchUtils.getCustomPowerUps(true);
		manageablePowerUps.value = manageable.sort((a, b) => a.bits - b.bits);
		nonManageablePowerUps.value = all.filter(
			(v) => manageable.findIndex((w) => w.id == v.id) == -1,
		);
	} catch (e) {
		//User is probably not an affiliate
		loading.value = false;
		return;
	}

	loading.value = false;
}

function open(): void {
	const ref = rootEl.value!;
	gsap.killTweensOf(ref);
	gsap.from(ref, {
		duration: 0.2,
		scaleX: 0,
		delay: 0.1,
		clearProps: "scaleX",
		ease: "back.out",
	});
	gsap.from(ref, { duration: 0.3, scaleY: 0, clearProps: "scaleY", ease: "back.out" });
}

function close(): void {
	if (rewardToTransfer.value) return;
	const ref = rootEl.value!;
	gsap.killTweensOf(ref);
	gsap.to(ref, { duration: 0.3, scaleX: 0, ease: "back.in" });
	gsap.to(ref, {
		duration: 0.2,
		scaleY: 0,
		delay: 0.1,
		clearProps: "scaleY, scaleX",
		ease: "back.in",
		onComplete: () => {
			emit("close");
		},
	});
}

function onClick(e: MouseEvent): void {
	let target = e.target as HTMLDivElement;
	const ref = rootEl.value!;
	while (
		target != document.body &&
		target != ref &&
		target &&
		!target.classList.contains("confirmView") &&
		target.dataset.type != "ContextSubMenu"
	) {
		target = target.parentElement as HTMLDivElement;
	}
	if (
		target != ref &&
		!target.classList.contains("confirmView") &&
		target.dataset.type != "ContextSubMenu"
	) {
		close();
	}
}
</script>

<style scoped lang="less">
.rewardslist {
	color: var(--color-text);
	padding: 0;

	.scrollable {
		height: 500px;
		width: 450px;
		max-height: 80%;
		max-width: 100%;
		overflow-x: hidden;
		overflow-y: auto;
		gap: 1em;
		display: flex;
		flex-direction: column;
		white-space: pre-line;

		&.loader {
			align-items: center;
			justify-content: center;
			margin: 0 auto;
			.icon {
				width: 30px;
				height: 30px;
			}
			p {
				color: #fff;
				font-style: italic;
				font-size: 1em;
			}
		}

		&.scope {
			align-items: center;
			justify-content: center;
			margin: 0 auto;
			p {
				max-width: 80%;
				text-align: center;
			}
		}

		&.rewards {
			gap: 0;
			overflow: hidden;

			.lists {
				flex: 1;
				min-height: 0;
				overflow-x: hidden;
				overflow-y: auto;
				display: flex;
				flex-direction: column;
				gap: 2em;
			}

			.createRewardBt {
				transition: background-color 0.25s;
				background-color: var(--background-color-fader);
				border-radius: var(--border-radius);
				padding: 2em;
				width: calc(25% - 0.5em);
				.icon {
					height: 1em;
					color: var(--color-text);
					transition: transform 0.25s;
				}
				&:hover {
					background-color: var(--background-color-fade);
					.icon {
						transform: scale(1.5);
					}
				}
			}
		}

		.list {
			gap: 0.5em;
			display: flex;
			flex-direction: row;
			flex-wrap: wrap;
			justify-content: center;
			h1 {
				position: sticky;
			}
		}

		.tabbar {
			gap: 0.5em;
			padding: 0.5em;
			display: flex;
			align-items: center;
			flex-shrink: 0;
			width: 100%;
			.tabmenu {
				flex: 1;
			}
		}

		.head {
			display: flex;
			flex-direction: row;
			justify-content: flex-start;
			align-items: center;
			width: 100%;
			position: sticky;
			top: 0;
			z-index: 1;
			line-height: 1.1em;
			background: linear-gradient(
				180deg,
				var(--color-text-inverse) 30%,
				var(--color-text-inverse-fadest) 90%,
				transparent 90%
			);
			margin-bottom: -1em;

			h1 {
				gap: 0.5em;
				display: flex;
				flex-direction: row;
				align-items: center;
				justify-content: center;
				flex-grow: 1;
				padding: 0.5em;
				padding-bottom: 1em;
				line-height: 1em;

				& > .icon {
					height: 1em;
				}
			}

			.backBt {
				z-index: 1;
				padding: 0.75em;
				flex-shrink: 0;
			}
		}
		.subtitle {
			padding: 0 0.5em;
		}
	}

	.empty {
		text-align: center;
	}
}

@media only screen and (max-width: 450px) {
	.rewardslist {
		.scrollable {
			height: 100%;
			width: 100%;
			max-height: 100%;
		}
	}
}
</style>
