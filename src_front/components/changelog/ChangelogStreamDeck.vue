<template>
	<TTButton
		type="link"
		class="changelogstreamdeck"
		big
		target="_blank"
		href="https://apps.elgato.com/plugins/fr.twitchat"
		icon="elgato"
		>{{ t("changelog.streamdeck_plugin") }}</TTButton
	>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import TTButton from "../TTButton.vue";

const { t } = useI18n();
</script>

<style scoped lang="less">
.changelogstreamdeck {
	:deep(.background) {
		background-color: #1c40ff !important;
	}

	&:hover {
		:deep(.background) {
			background-color: lighten(#1c40ff, 10%) !important;
		}
	}
}
</style>
