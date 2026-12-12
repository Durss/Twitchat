<template>
	<div class="rewardlisttransferform">
		<ul class="steps">
			<template v-for="(stepIndex, position) in visibleSteps" :key="stepIndex">
				<li class="card-item" :class="'step_' + stepIndex">
					<span class="index">{{ position + 1 }}</span>
					<i18n-t
						class="details"
						scope="global"
						tag="div"
						:keypath="labelPrefix + 'transfer_steps[' + stepIndex + ']'"
					>
						<template #DASHBOARD>
							<TTButton
								primary
								type="link"
								:href="DASHBOARD_URL"
								target="_blank"
								icon="newtab"
								>{{ t("rewards.manage.transfer_step_dashboardBt") }}</TTButton
							>
						</template>
						<template #REWARD><mark>{{ props.reward.title }}</mark></template>
						<template #RECREATE>
							<div class="transfered" v-if="recreated">
								<Icon name="checkmark" />{{
									t(labelPrefix + "transfer_step_recreate_done")
								}}
							</div>
							<TTButton
								primary
								v-else-if="!error"
								:loading="tranfering"
								@click="executeTransfer()"
								:icon="isPowerUp ? 'bits' : 'channelPoints'"
								>{{ t(labelPrefix + "transfer_step_recreateBt") }}</TTButton
							>
							<div
								class="card-item alert error"
								@click="error = ''"
								v-else-if="error"
							>
								{{ error }}
							</div>
						</template>
						<template #UPDATE_REFS>
							<div class="references">
								<div class="title">
									{{
										t(
											labelPrefix + "transfer_step_refs_title",
											{ COUNT: referenceList.length },
											referenceList.length,
										)
									}}
									<i>{{
										t("rewards.manage.transfer_step_refs_title_example")
									}}</i>
								</div>
								<!-- <div class="reference" v-for="item in referenceList" :key="item.key">
									<img
										:src="item.iconURL"
										v-if="item.iconURL"
										:style="{ backgroundColor: item.iconBG }"
									/>
									<Icon :name="item.icon" v-else />
									<span class="label">{{ item.label }}</span>
								</div> -->
							</div>
							<div class="transfered" v-if="referencesUpdated">
								<Icon name="checkmark" />{{
									t(labelPrefix + "transfer_step_updateRefs_done")
								}}
							</div>
							<TTButton
								v-else
								:primary="!!newRewardId"
								:disabled="!newRewardId"
								@click="updateReferences()"
								icon="refresh"
								>{{ t("rewards.manage.transfer_step_updateRefsBt") }}</TTButton
							>
						</template>
						<template #ICONS v-if="props.reward.image">
							<div class="icons">
								<a
									v-if="props.reward.image?.url_1x"
									:href="props.reward.image.url_1x"
									target="_blank"
									:download="props.reward.title + '_28px.png'"
									v-tooltip="t('rewards.manage.download_icon_tt')"
								>
									<img :src="props.reward.image.url_1x" />
									<span>28x28</span>
								</a>
								<a
									v-if="props.reward.image?.url_2x"
									:href="props.reward.image.url_2x"
									target="_blank"
									:download="props.reward.title + '_56px.png'"
									v-tooltip="t('rewards.manage.download_icon_tt')"
								>
									<img :src="props.reward.image.url_2x" />
									<span>56x56</span>
								</a>
								<a
									v-if="props.reward.image?.url_4x"
									:href="props.reward.image.url_4x"
									target="_blank"
									:download="props.reward.title + '_112px.png'"
									v-tooltip="t('rewards.manage.download_icon_tt')"
								>
									<img :src="props.reward.image.url_4x" />
									<span>112x112</span>
								</a>
							</div>
						</template>
					</i18n-t>
				</li>
			</template>
		</ul>
	</div>
</template>

<script setup lang="ts">
import { storeRewards as useStoreRewards } from "@/store/rewards/storeRewards";
import type { TwitchDataTypes } from "@/types/twitch/TwitchDataTypes";
import TriggerUtils from "@/utils/TriggerUtils";
import TwitchUtils from "@/utils/twitch/TwitchUtils";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import TTButton from "../TTButton.vue";

//Indexes of the optional steps in "rewards.manage.transfer_steps"
//and "rewards.manage.powerup.transfer_steps"
const STEP_UPDATE_REFS = 3;
const STEP_ICONS = 4;

//Custom power ups are created from the same dashboard page as rewards
const DASHBOARD_URL = "https://dashboard.twitch.tv/viewer-rewards/channel-points/rewards";

type ReferenceEntry = {
	key: string;
	label: string;
	icon: string;
	iconURL?: string;
	iconBG?: string;
};

const props = defineProps<{
	/**
	 * Channel point reward or custom power up to transfer
	 */
	reward: TwitchDataTypes.Reward | TwitchDataTypes.CustomPowerUp;
}>();

const emit = defineEmits<{
	transferDone: [];
}>();

const { t, tm } = useI18n();
const storeRewards = useStoreRewards();

const error = ref("");
const recreated = ref(false);
const tranfering = ref(false);
const newRewardId = ref("");
const referencesUpdated = ref(false);

const isPowerUp = computed(() => "bits" in props.reward);

/**
 * Power ups have their own version of the labels mentioning a reward
 */
const labelPrefix = computed(() =>
	isPowerUp.value ? "rewards.manage.powerup." : "rewards.manage.",
);

/**
 * Everything using the reward being transfered.
 * Computed once: nothing is supposed to change them while this form is open
 */
const referenceList = buildReferenceList();

/**
 * Indexes of the steps to display, optional steps are hidden when useless
 */
const visibleSteps = computed(() => {
	const count = (tm(labelPrefix.value + "transfer_steps") as unknown[]).length;
	const res: number[] = [];
	for (let i = 0; i < count; i++) {
		if (i === STEP_UPDATE_REFS && referenceList.length === 0) continue;
		if (i === STEP_ICONS && !props.reward.image) continue;
		res.push(i);
	}
	return res;
});

function buildReferenceList(): ReferenceEntry[] {
	const refs = isPowerUp.value
		? { ...storeRewards.getPowerUpReferences(props.reward.id), raffles: [] }
		: storeRewards.getRewardReferences(props.reward.id);
	const res: ReferenceEntry[] = refs.triggers.map((trigger) => {
		const infos = TriggerUtils.getTriggerDisplayInfo(trigger);
		return {
			key: trigger.id,
			label: infos.label || (infos.labelKey ? t(infos.labelKey) : ""),
			icon: infos.icon,
			iconURL: infos.iconURL,
			iconBG: infos.iconBgColor,
		};
	});
	refs.raffles.forEach((_raffle, index) => {
		res.push({
			key: "raffle_" + index,
			label: t("rewards.manage.transfer_step_refs_raffle"),
			icon: "ticket",
		});
	});
	refs.creditsSlots.forEach((slot) => {
		res.push({
			key: slot.id,
			label: t("rewards.manage.transfer_step_refs_credits", { SLOT: slot.label }),
			icon: "credits",
		});
	});
	return res;
}

async function executeTransfer(): Promise<void> {
	error.value = "";
	const reward = props.reward!;
	tranfering.value = true;
	//Settings shared by rewards and power ups
	const data = {
		title: reward.title,
		is_enabled: reward.is_enabled,
		background_color: reward.background_color,
		global_cooldown_seconds: reward.global_cooldown_setting.global_cooldown_seconds,
		is_global_cooldown_enabled: reward.global_cooldown_setting.is_enabled,
		max_per_stream: reward.max_per_stream_setting.max_per_stream,
		is_max_per_stream_enabled: reward.max_per_stream_setting.is_enabled,
		max_per_user_per_stream: reward.max_per_user_per_stream_setting.max_per_user_per_stream,
		is_max_per_user_per_stream_enabled: reward.max_per_user_per_stream_setting.is_enabled,
		is_user_input_required: reward.is_user_input_required,
		prompt: reward.prompt,
	};
	const res =
		"bits" in reward
			? await TwitchUtils.createCustomPowerUp({ ...data, bits: reward.bits.toString() })
			: await TwitchUtils.createReward({
					...data,
					cost: reward.cost,
					should_redemptions_skip_request_queue:
						reward.should_redemptions_skip_request_queue,
				});

	if (typeof res == "string") {
		error.value = res;
	} else if (res === false) {
		error.value = t(
			isPowerUp.value ? "error.powerups.create_unknown" : "error.rewards.create_unknown",
		);
	} else {
		recreated.value = true;
		newRewardId.value = res.id;
		if (storeRewards.jumpscareReward[reward.id]) {
			storeRewards.setJumpscareReward(res.id, true);
			storeRewards.setJumpscareReward(reward.id, false);
		}
		if (isPowerUp.value) void storeRewards.loadPowerUps();
		else void storeRewards.loadRewards();
		emit("transferDone");
	}
	tranfering.value = false;
}

/**
 * Replaces any reference to the old reward (triggers, raffles, ...) with the new one
 */
function updateReferences(): void {
	if (!newRewardId.value) return;
	if (isPowerUp.value) {
		storeRewards.replacePowerUpReferences(props.reward.id, newRewardId.value);
	} else {
		storeRewards.replaceRewardReferences(props.reward.id, newRewardId.value);
	}
	referencesUpdated.value = true;
}
</script>

<style scoped lang="less">
.rewardlisttransferform {
	line-height: 1.25em;
	.icon {
		height: 1em;
		vertical-align: bottom;
		margin-left: 0.25em;
	}

	.button {
		flex-wrap: nowrap;
	}

	.steps {
		max-width: 80%;
		margin: 0 auto;
		li {
			display: flex;
			gap: 1em;
			margin-bottom: 0.5em;
			.index {
				font-weight: bold;
				margin: -0.5em;
				padding: 0.5em;
				width: 2em;
				flex-shrink: 0;
				background-color: var(--color-secondary);
				display: flex;
				align-items: center;
				justify-content: center;
			}
			.details {
				flex-grow: 1;
				text-align: center;
				text-wrap: balance;
				.error {
					cursor: pointer;
				}
			}
			.transfered {
				font-style: italic;
				.icon {
					margin-right: 0.5em;
				}
			}
			.references {
				gap: 0.25em;
				display: flex;
				flex-direction: column;
				margin-bottom: 0.5em;
				text-align: left;
				.title {
					i {
						font-size: 0.8em;
						opacity: 0.7;
					}
				}
				// .reference {
				// 	gap: 0.5em;
				// 	display: flex;
				// 	flex-direction: row;
				// 	align-items: center;
				// 	padding: 0.25em 0.5em;
				// 	font-size: 0.9em;
				// 	border-radius: var(--border-radius);
				// 	background-color: var(--background-color-fadest);
				// 	img,
				// 	.icon {
				// 		width: 1.5em;
				// 		height: 1.5em;
				// 		margin: 0;
				// 		flex-shrink: 0;
				// 		object-fit: contain;
				// 		border-radius: var(--border-radius);
				// 	}
				// 	.label {
				// 		overflow: hidden;
				// 		white-space: nowrap;
				// 		text-overflow: ellipsis;
				// 	}
				// }
			}
			.step-4 {
				display: flex;
				flex-direction: row;
			}
			.icons {
				display: flex;
				flex-direction: row;
				align-items: center;
				justify-content: center;
				padding-top: 0;
				padding-bottom: 0;
				a {
					gap: 0.5em;
					display: flex;
					flex-direction: column;
					align-items: center;
					justify-content: center;
					padding: 0.5em;
					align-self: stretch;
					text-decoration: none;
					img {
						height: 2.5em;
					}
					span {
						color: var(--color-text);
						font-size: 0.8em;
					}
					&:hover {
						background-color: var(--color-light-fader);
						border-radius: var(--border-radius);
					}
					&:first-of-type img {
						height: 1.5em;
					}
					&:nth-of-type(2) img {
						height: 2em;
					}
				}
			}
		}
	}
}
</style>
