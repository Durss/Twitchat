<template>
	<div
		class="chatstreamsocketaction chatMessage highlight"
		@contextmenu="onContextMenu($event, messageData, $el)"
	>
		<Icon name="streamsocket" alt="streamsocket" class="icon" />

		<i18n-t scope="global" keypath="chat.stream_socket.action" tag="span" class="holder">
			<template #USER>
				<a
					class="userlink"
					:href="getProfilePage(messageData.user)"
					target="_blank"
					@click.prevent="
						openUserCard(messageData.user, messageData.channel_id, messageData.platform)
					"
					>{{ messageData.user.displayName }}</a
				>
			</template>
			<template #ACTION>
				<strong>{{ messageData.actionName }}</strong>
			</template>
		</i18n-t>

		<div class="points" v-if="messageData.points">
			<Icon name="coin" />
			<strong>{{ messageData.points }}</strong>
		</div>
	</div>
</template>

<script lang="ts">
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import { Component, Prop, toNative } from "vue-facing-decorator";
import AbstractChatMessage from "./AbstractChatMessage";
import Icon from "../Icon.vue";

@Component({
	components: {
		Icon,
	},
	emits: [],
})
class ChatStreamSocketAction extends AbstractChatMessage {
	@Prop
	declare messageData: TwitchatDataTypes.MessageStreamSocketActionData;
}
export default toNative(ChatStreamSocketAction);
</script>

<style scoped lang="less">
.chatstreamsocketaction {
	.holder {
		flex-grow: 1;
	}
	.points {
		gap: 0.25em;
		display: flex;
		flex-direction: row;
		align-items: center;
		font-size: 1.25em;
		.icon {
			height: 1em;
		}
	}
}
</style>
