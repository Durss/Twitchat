<template>
	<div class="triggeractiondelayentry triggerActionLight">
		<Icon name="dragZone" class="orderBt" data-noselect v-tooltip="t('triggers.reorder_tt')" />

		<ToggleButton v-model="props.action.enabled" small @change="emit('toggle', $event)" />

		<Icon name="timer" class="icon" theme="light" data-noselect />

		<ParamItem
			class="field"
			noBackground
			placeholdersAsPopout
			:paramData="param_delay"
			v-model="props.action.delay"
		/>

		<div class="actions">
			<TTButton
				v-if="!props.action.conditionList"
				transparent
				icon="merge"
				light
				@click="emit('addCondition')"
				v-tooltip="t('triggers.condition.add_tt')"
			/>
			<TTButton alert icon="trash" @click="emit('delete')" />
		</div>
	</div>
</template>

<script setup lang="ts">
import Icon from "@/components/Icon.vue";
import TTButton from "@/components/TTButton.vue";
import ToggleButton from "@/components/ToggleButton.vue";
import ParamItem from "@/components/params/ParamItem.vue";
import { useTriggerActionPlaceholders } from "@/composables/useTriggerActionPlaceholders";
import type {
	ITriggerPlaceholder,
	TriggerActionDelayData,
	TriggerData,
} from "@/types/TriggerActionDataTypes";
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import { onBeforeMount, ref } from "vue";
import { useI18n } from "vue-i18n";

const props = defineProps<{
	action: TriggerActionDelayData;
	triggerData: TriggerData;
}>();

const emit = defineEmits<{
	delete: [];
	addCondition: [];
	toggle: [enabled: boolean];
}>();

const { t } = useI18n();

const param_delay = ref<TwitchatDataTypes.ParameterData<number | string>>({
	type: "duration",
	value: 0,
	allowMs: true,
});

/**
 * Called when the available placeholder list is updated
 */
function onPlaceholderUpdate(list: ITriggerPlaceholder<unknown>[]): void {
	param_delay.value.placeholderList = list;
}

useTriggerActionPlaceholders(props.action, props.triggerData, onPlaceholderUpdate);

onBeforeMount(() => {
	if (!props.action.delay) props.action.delay = 0;
});
</script>

<style scoped lang="less">
.triggeractiondelayentry {
	.field {
		//Make the duration field blend within the action's background
		:deep(.durationform) {
			color: var(--color-light);
			background-color: transparent;
			padding-top: 0;
			padding-bottom: 0;
			padding-left: 0;
		}
		:deep(.content) {
			gap: 0.5em;
			display: flex;
			flex-direction: row;
			align-items: stretch;
			&::before {
				display: none;
			}
			.placeholderselector {
				border-radius: 0;
				position: relative;
				transform: none;
				top: auto;
				right: auto;
			}
			.durationform {
				padding-right: 0;
			}
			.duration > .button {
				padding-right: 0.7em;
			}
		}
	}
}
</style>
