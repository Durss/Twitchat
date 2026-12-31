<template>
	<!-- Stop events the carousel and the changelog use to change slide -->
	<div class="changelogplaceholders card-item" @keyup.stop @touchstart.stop>
		<TextInputWithHighlights
			v-model="text"
			:placeholders="placeholders"
			:placeholder="t('changelog.placeholders_demo.empty')"
			minRows="2"
			multiline
		/>
		<div class="result" v-if="result">
			<span class="label">{{ t("changelog.placeholders_demo.result") }}</span>
			<span class="value">{{ result }}</span>
		</div>
	</div>
</template>

<script setup lang="ts">
import {
	TriggerEventPlaceholders,
	TriggerEventPlaceholdersByTag,
} from "@/types/TriggerActionDataTypes";
import { TriggerTypes } from "@/types/TriggerTypes";
import {
	findPlaceholders,
	splicePlaceholders,
	unescapeLiteralPlaceholders,
} from "@/utils/PlaceholderModifiers";
import { computed, defineAsyncComponent, ref } from "vue";
import { useI18n } from "vue-i18n";

//Avoids loading CodeMirror with the chat
const TextInputWithHighlights = defineAsyncComponent(
	() => import("../TextInputWithHighlights.vue"),
);

const { t } = useI18n();

const placeholders = TriggerEventPlaceholders(TriggerTypes.ANY_MESSAGE);
const placeholdersByTag = TriggerEventPlaceholdersByTag(placeholders);

const text = ref(
	t("changelog.placeholders_demo.text", {
		USER: "{USER.uppercase}",
		TITLE: "{MY_STREAM_TITLE}",
	}),
);

/**
 * Text as a trigger would write it, using the example value of the placeholders
 */
const result = computed(() => {
	const found = findPlaceholders(text.value, (tag) => placeholdersByTag.has(tag));
	return unescapeLiteralPlaceholders(
		splicePlaceholders(
			text.value,
			found,
			(tag) => placeholdersByTag.get(tag)?.example || undefined,
		),
	);
});
</script>

<style scoped lang="less">
.changelogplaceholders {
	gap: 0.5em;
	display: flex;
	flex-direction: column;
	width: 100%;
	text-align: left;
	margin-top: -1em;

	.result {
		gap: 0.5em;
		display: flex;
		flex-direction: row;
		line-height: 1.4em;

		.label {
			flex-shrink: 0;
			font-style: italic;
			opacity: 0.7;
		}

		.value {
			min-width: 0;
			white-space: pre-wrap;
			overflow-wrap: anywhere;
		}
	}
}
</style>
