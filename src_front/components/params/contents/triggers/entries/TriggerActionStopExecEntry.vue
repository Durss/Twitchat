<template>
	<div class="triggeractionstopexecentry triggerActionLight">
		<Icon name="dragZone" class="orderBt" data-noselect v-tooltip="t('triggers.reorder_tt')" />

		<ToggleButton
			class="field"
			v-model="props.action.enabled"
			small
			@change="emit('toggle', $event)"
		/>

		<Icon name="stop" />

		<span class="label">{{ t("triggers.actions.trigger_stop.info") }}</span>

		<div class="actions">
			<TTButton
				v-if="!props.action.conditionList"
				transparent
				icon="merge"
				@click="emit('addCondition')"
				v-tooltip="t('triggers.condition.add_tt')"
			/>
			<TTButton class="deleteBt" alert icon="trash" @click="emit('delete')" />
		</div>
	</div>
</template>

<script setup lang="ts">
import Icon from "@/components/Icon.vue";
import TTButton from "@/components/TTButton.vue";
import ToggleButton from "@/components/ToggleButton.vue";
import type { TriggerActionStopExecData } from "@/types/TriggerActionDataTypes";
import { useI18n } from "vue-i18n";

const props = defineProps<{
	action: TriggerActionStopExecData;
}>();

const emit = defineEmits<{
	delete: [];
	addCondition: [];
	toggle: [enabled: boolean];
}>();

const { t } = useI18n();
</script>

<style scoped lang="less">
.triggeractionstopexecentry {
	.label {
		text-align: center;
		white-space: pre-line;
		line-height: 1em;
		padding: 0.25em;
	}
}
</style>
