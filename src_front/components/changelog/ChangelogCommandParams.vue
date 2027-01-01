<template>
	<!-- Stop events the carousel and the changelog use to change slide -->
	<div class="changelogcommandparams card-item" @keyup.stop @touchstart.stop>
		<TriggerActionCommandArgumentParams :triggerData="triggerData" />
	</div>
</template>

<script setup lang="ts">
import type { TriggerData } from "@/types/TriggerActionDataTypes";
import { TriggerTypes } from "@/types/TriggerTypes";
import { reactive } from "vue";
import TriggerActionCommandArgumentParams from "../params/contents/triggers/TriggerActionCommandArgumentParams.vue";

/**
 * Fake trigger edited by the demo, it's never saved
 */
const triggerData = reactive<TriggerData>({
	id: "changelog_demo",
	type: TriggerTypes.CHAT_COMMAND,
	enabled: false,
	actions: [],
	chatCommand: "!sendlog",
	chatCommandCapture: {
		mode: "pattern",
		pattern: "{USER} {MESSAGE...}",
		regex: "",
		regexEdited: false,
	},
});
</script>

<style scoped lang="less">
.changelogcommandparams {
	width: 100%;
	text-align: left;
	margin-top: -1em;
}
</style>
