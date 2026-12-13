<template>
	<div class="chathistorysplitter chatMessage">
		<span class="label">{{ $t("chat.splitter.label") }}</span>
	</div>
</template>

<script setup lang="ts">
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";

const props = defineProps<{
	messageData: TwitchatDataTypes.MessageHistorySplitterData;
}>();
const emits = defineEmits<{
	onRead: [];
}>();
</script>

<style scoped lang="less">
.chathistorysplitter {
	display: flex;
	flex-direction: row;
	align-items: flex-end;
	align-items: center;
	.label {
		color: var(--color-light);
		background-color: var(--color-alert);
		font-weight: bold;
		font-size: 0.6em;
		border-radius: 0.5em;
		position: relative;
		text-transform: uppercase;
		padding: 0 0.5em;
		@supports (text-box: trim-both cap alphabetic) {
			text-box: trim-both cap alphabetic;
			padding: 4px;
		}

		&::before {
			content: "";
			position: absolute;
			width: 0;
			height: 0;
			left: 1px;
			top: 50%;
			transform: translate(-100%, -50%);
			border-top: 0.6em solid transparent;
			border-bottom: 0.6em solid transparent;
			border-right: 0.6em solid var(--color-alert);
		}
	}
	&::before {
		content: "";
		display: inline-block;
		height: 1px;
		background-color: var(--color-alert);
		width: 100%;
	}
}
</style>
