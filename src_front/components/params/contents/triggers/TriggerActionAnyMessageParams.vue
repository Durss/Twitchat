<template>
	<div class="triggeractionanymessageparams">
		<ParamItem
			secondary
			noBackground
			:paramData="param_globalCD"
			v-model="triggerData.cooldown!.global"
		>
			<template #composite>
				<TTButton
					class="resetBt"
					icon="refresh"
					v-tooltip="$t('triggers.actions.chat.reset_cooldown_tt')"
					@click="TriggerActionHandler.instance.resetGlobalCooldown(triggerData.id)"
					transparent
					light
				></TTButton>
			</template>
		</ParamItem>
		<ParamItem
			secondary
			noBackground
			:paramData="param_userCD"
			v-model="triggerData.cooldown!.user"
		>
			<template #composite>
				<TTButton
					class="resetBt"
					icon="refresh"
					v-tooltip="$t('triggers.actions.chat.reset_cooldown_tt')"
					@click="TriggerActionHandler.instance.resetUsersCooldown(triggerData.id)"
					transparent
					light
				></TTButton>
			</template>
		</ParamItem>
		<ParamItem
			secondary
			noBackground
			:paramData="param_alertCD"
			v-model="triggerData.cooldown!.alert"
		/>

		<ToggleBlock
			class="block permissions"
			:open="false"
			:title="$t('triggers.actions.chat.allowed_users')"
			:icons="['user']"
			small
		>
			<PermissionsForm v-model="triggerData.permissions!" />
		</ToggleBlock>
	</div>
</template>

<script setup lang="ts">
import PermissionsForm from "@/components/PermissionsForm.vue";
import ToggleBlock from "@/components/ToggleBlock.vue";
import TTButton from "@/components/TTButton.vue";
import type { TriggerData } from "@/types/TriggerActionDataTypes";
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import TriggerActionHandler from "@/utils/triggers/TriggerActionHandler";
import Utils from "@/utils/Utils";
import { onBeforeMount, ref } from "vue";
import ParamItem from "../../ParamItem.vue";

const props = defineProps<{
	triggerData: TriggerData;
}>();

const param_globalCD = ref<TwitchatDataTypes.ParameterData<number>>({
	type: "number",
	value: 0,
	icon: "timeout",
	min: 0,
	max: 60 * 60 * 12,
	labelKey: "triggers.actions.chat.param_globalCD",
});
const param_userCD = ref<TwitchatDataTypes.ParameterData<number>>({
	type: "number",
	value: 0,
	icon: "timeout",
	min: 0,
	max: 60 * 60 * 12,
	labelKey: "triggers.actions.chat.param_userCD",
});
const param_alertCD = ref<TwitchatDataTypes.ParameterData<boolean>>({
	type: "boolean",
	value: false,
	icon: "whispers",
	labelKey: "triggers.actions.chat.param_alertCD",
});

onBeforeMount(() => {
	if (!props.triggerData.permissions) {
		props.triggerData.permissions = Utils.getDefaultPermissions();
	}
	if (!props.triggerData.cooldown) {
		props.triggerData.cooldown = {
			global: 0,
			user: 0,
			//Off by default as it answers every message sent while cooling down
			alert: false,
		};
	}
});
</script>

<style scoped lang="less">
.triggeractionanymessageparams {
	display: flex;
	flex-direction: column;
	gap: 0.5em;

	.resetBt {
		flex-grow: 0;
		flex-shrink: 0;
	}
}
</style>
