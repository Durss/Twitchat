<template>
	<div class="triggeractionpowerupentry triggerActionForm">
		<ParamItem :paramData="param_action" v-model="action.powerUpAction.action" />

		<template v-if="action.powerUpAction.action != 'create'">
			<div class="card-item" v-if="loading"><Icon name="loader" class="loader" /></div>
			<ParamItem
				:paramData="param_powerUp"
				v-else-if="param_powerUp.listValues!.length > 0"
				v-model="action.powerUpAction.powerUpId"
			/>
			<div v-else class="card-item alert noPowerup">
				<p>{{ t("triggers.actions.powerup.no_manageable_powerup") }}</p>
				<TTButton icon="bits" @click="storeParams.openPanel('powerups')" alert light>{{
					t("triggers.actions.powerup.create_powerup_bt")
				}}</TTButton>
			</div>
		</template>

		<ParamItem
			:paramData="param_state"
			v-if="action.powerUpAction.action == 'toggle' && param_powerUp.listValues!.length > 0"
			v-model="action.powerUpAction.state"
		/>

		<RewardListEditForm
			v-if="action.powerUpAction.action == 'create'"
			v-model="action.powerUpAction.powerUpEdit"
			:placeholderList="placeholderList"
			triggerMode
			powerUp
		/>

		<RewardListEditForm
			v-if="action.powerUpAction.action == 'edit' && selectedPowerUp"
			:reward="selectedPowerUp"
			v-model="action.powerUpAction.powerUpEdit"
			:placeholderList="placeholderList"
			triggerMode
			powerUp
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
	TriggerActionPowerUpDataActionList,
	TriggerActionRewardDataStateList,
	type TriggerActionPowerUpData,
	type TriggerActionPowerUpDataAction,
	type TriggerActionRewardDataState,
	type TriggerData,
} from "@/types/TriggerActionDataTypes";
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import type { TwitchDataTypes } from "@/types/twitch/TwitchDataTypes";
import TwitchUtils from "@/utils/twitch/TwitchUtils";
import { computed, onBeforeMount, ref } from "vue";
import { useI18n } from "vue-i18n";

const { t } = useI18n();
const storeParams = useStoreParams();

/**
 * Same as TriggerActionRewardEntry, for custom power ups.
 * No refund option: power ups are always fulfilled.
 */
const props = defineProps<{
	action: TriggerActionPowerUpData;
	triggerData: TriggerData;
}>();

const loading = ref(true);
//Only the power ups created by Twitchat can be changed
const powerUps = ref<TwitchDataTypes.CustomPowerUp[]>([]);

const param_action = ref<
	TwitchatDataTypes.ParameterData<TriggerActionPowerUpDataAction, TriggerActionPowerUpDataAction>
>({
	type: "list",
	value: "toggle",
	labelKey: "triggers.actions.powerup.param_action",
	listValues: TriggerActionPowerUpDataActionList.map((v) => {
		return { value: v, labelKey: "triggers.actions.powerup.param_action_" + v };
	}),
});
const param_powerUp = ref<TwitchatDataTypes.ParameterData<string, string>>({
	type: "list",
	value: "",
	labelKey: "triggers.actions.powerup.param_powerup",
	listValues: [],
});
const param_state = ref<
	TwitchatDataTypes.ParameterData<TriggerActionRewardDataState, TriggerActionRewardDataState>
>({
	type: "list",
	value: "toggle",
	labelKey: "triggers.actions.powerup.param_state",
	listValues: TriggerActionRewardDataStateList.map((v) => {
		return { value: v, labelKey: "triggers.actions.reward.param_state_" + v };
	}),
});

const { placeholderList } = useTriggerActionPlaceholders(props.action, props.triggerData);

const selectedPowerUp = computed(() =>
	powerUps.value.find((v) => v.id == props.action.powerUpAction.powerUpId),
);

onBeforeMount(() => {
	if (!props.action.powerUpAction) {
		props.action.powerUpAction = {
			action: "toggle",
			state: "disable",
		};
	}

	if (!props.action.powerUpAction.powerUpEdit) {
		props.action.powerUpAction.powerUpEdit = {
			title: "",
			prompt: "",
			bits: "100",
			background_color: "#cc0000",
			is_enabled: true,
			is_paused: false,
			is_user_input_required: false,
			max_per_stream: 0,
			max_per_user_per_stream: 0,
			global_cooldown_seconds: 0,
			is_global_cooldown_enabled: false,
			is_max_per_stream_enabled: false,
			is_max_per_user_per_stream_enabled: false,
		};
	}

	void TwitchUtils.getCustomPowerUps(true).then((res) => {
		powerUps.value = res;
		param_powerUp.value.listValues = res
			.map((v) => {
				return { value: v.id, label: v.title };
			})
			.sort((a, b) => a.label.toLowerCase().localeCompare(b.label.toLowerCase()));
		loading.value = false;
	});
});
</script>

<style scoped lang="less">
.triggeractionpowerupentry {
	.noPowerup {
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
