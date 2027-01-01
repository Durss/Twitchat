<template>
	<MessageItem class="changelogyoutubejewels" v-if="message" :messageData="message" />
</template>

<script setup lang="ts">
import { storeDebug as useStoreDebug } from "@/store/debug/storeDebug";
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import { ref } from "vue";
import MessageItem from "../messages/MessageItem.vue";

const storeDebug = useStoreDebug();

const message = ref<TwitchatDataTypes.ChatMessageTypes | null>(null);

storeDebug.simulateMessage(
	"youtube_jewels_gift",
	(m) => {
		message.value = m;
		return true;
	},
	false,
);
</script>

<style scoped lang="less">
.changelogyoutubejewels {
	max-width: 300px;
}
</style>
