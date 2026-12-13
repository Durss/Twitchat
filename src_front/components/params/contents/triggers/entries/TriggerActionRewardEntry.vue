<template>
	<div class="triggeractionrewardentry triggerActionForm">
		<ParamItem :paramData="param_action" v-model="props.action.rewardAction.action" />

		<template v-if="param_action.value != 'create' && param_action.value != 'refund'">
			<div class="card-item" v-if="loading"><Icon name="loader" class="loader" /></div>
			<ParamItem
				:paramData="param_reward"
				v-else-if="param_reward.listValues!.length > 0"
				v-model="props.action.rewardAction.rewardId"
			/>
			<div v-else class="card-item alert noReward">
				<p>{{ t("triggers.actions.reward.no_manageable_reward") }}</p>
				<TTButton icon="bits" @click="storeParams.openPanel('rewards')" alert light>{{
					t("triggers.actions.reward.create_reward_bt")
				}}</TTButton>
			</div>
		</template>

		<ParamItem
			:paramData="param_state"
			v-if="param_action.value == 'toggle' && param_reward.listValues!.length > 0"
			v-model="props.action.rewardAction.state"
		/>

		<RewardListEditForm
			v-if="param_action.value == 'create'"
			v-model="props.action.rewardAction.rewardEdit"
			:placeholderList="placeholderList"
			triggerMode
		/>

		<RewardListEditForm
			v-if="param_action.value == 'edit' && selectedRewardData"
			:reward="selectedRewardData"
			v-model="props.action.rewardAction.rewardEdit"
			:placeholderList="placeholderList"
			triggerMode
		/>
	</div>
</template>

<script setup lang="ts">
import Icon from "@/components/Icon.vue";
import TTButton from "@/components/TTButton.vue";
import RewardListEditForm from "@/components/chatform/RewardListEditForm.vue";
import ParamItem from "@/components/params/ParamItem.vue";
import { useTriggerActionPlaceholders } from "@/composables/useTriggerActionPlaceholders";
import { storeParams as useStoreParams } from "@/store/params/storeParams";
import {
	TriggerActionRewardDataActionList,
	TriggerActionRewardDataStateList,
	type TriggerActionRewardData,
	type TriggerActionRewardDataAction,
	type TriggerActionRewardDataState,
	type TriggerData,
} from "@/types/TriggerActionDataTypes";
import { TriggerTypes } from "@/types/TriggerTypes";
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import type { TwitchDataTypes } from "@/types/twitch/TwitchDataTypes";
import TwitchUtils from "@/utils/twitch/TwitchUtils";
import { computed, onBeforeMount, ref } from "vue";
import { useI18n } from "vue-i18n";

const props = defineProps<{
	action: TriggerActionRewardData;
	rewards: TwitchDataTypes.Reward[];
	triggerData: TriggerData;
}>();

const { t } = useI18n();
const storeParams = useStoreParams();

const loading = ref(true);
const param_reward = ref<TwitchatDataTypes.ParameterData<string, string>>({
	type: "list",
	value: "",
	labelKey: "triggers.actions.reward.param_reward",
});
const param_action = ref<
	TwitchatDataTypes.ParameterData<TriggerActionRewardDataAction, TriggerActionRewardDataAction>
>({ type: "list", value: "toggle", labelKey: "triggers.actions.reward.param_action" });
const param_state = ref<
	TwitchatDataTypes.ParameterData<TriggerActionRewardDataState, TriggerActionRewardDataState>
>({ type: "list", value: "toggle", labelKey: "triggers.actions.reward.param_state" });

const { placeholderList } = useTriggerActionPlaceholders(props.action, props.triggerData);

const selectedRewardData = computed(() =>
	props.rewards.find((v) => v.id == param_reward.value.value),
);

onBeforeMount(() => {
	param_action.value.listValues =
		TriggerActionRewardDataActionList.filter((v) => {
			//Remove "refund" option if not a reward trigger type
			if (props.triggerData.type != TriggerTypes.REWARD_REDEEM) {
				return v != "refund";
			}
			return true;
		}).map((v) => {
			return { value: v, labelKey: "triggers.actions.reward.param_action_" + v };
		}) || [];

	param_state.value.listValues = TriggerActionRewardDataStateList.map((v) => {
		return { value: v, labelKey: "triggers.actions.reward.param_state_" + v };
	});
	param_reward.value.listValues = [];
	void TwitchUtils.getRewards(false, true).then((res) => {
		param_reward.value.listValues = res
			.map((v) => {
				return { value: v.id, label: v.title };
			})
			.sort((a, b) => a.label.toLowerCase().localeCompare(b.label.toLowerCase()));
		//If it's a reward trigger, make sure the reward is refundable
		//if not, remove the refund option
		if (props.triggerData.type == TriggerTypes.REWARD_REDEEM) {
			const reward = res.find((v) => v.id == props.triggerData.rewardId);
			if (!reward || reward.should_redemptions_skip_request_queue) {
				param_action.value.listValues = param_action.value.listValues?.filter(
					(v) => v.value != "refund",
				);
			}
		}
		loading.value = false;
	});
	if (!props.action.rewardAction) {
		props.action.rewardAction = {
			action: "toggle",
			state: "disable",
		};
	}

	if (!props.action.rewardAction.rewardEdit) {
		props.action.rewardAction.rewardEdit = {
			title: "",
			prompt: "",
			cost: 100,
			background_color: "#cc0000",
			is_enabled: true,
			is_paused: false,
			is_user_input_required: false,
			should_redemptions_skip_request_queue: false,
			max_per_stream: 0,
			max_per_user_per_stream: 0,
			global_cooldown_seconds: 0,
			is_global_cooldown_enabled: false,
			is_max_per_stream_enabled: false,
			is_max_per_user_per_stream_enabled: false,
		};
	}
});
</script>

<style scoped lang="less">
.triggeractionrewardentry {
	.noReward {
		white-space: pre-line;
		line-height: 1.1em;
		gap: 0.25em;
		display: flex;
		flex-direction: column;
		align-items: center;
		.icon {
			margin-right: 0;
			height: 1em;
			vertical-align: bottom;
		}
	}

	.loader {
		height: 2em;
		width: 2em;
		margin: auto;
		display: block;
	}
}
</style>
