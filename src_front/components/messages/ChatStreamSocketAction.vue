<template>
	<div
		class="chatstreamsocketaction chatMessage highlight"
		ref="rootEl"
		@contextmenu="onContextMenu($event, props.messageData, rootEl!)"
	>
		<Icon name="streamsocket" alt="streamsocket" class="icon" />

		<div class="holder">
			<i18n-t scope="global" keypath="chat.stream_socket.action" tag="span">
				<template #USER>
					<a
						class="userlink"
						:href="getProfilePage(props.messageData.user)"
						target="_blank"
						@click.prevent="
							openUserCard(
								props.messageData.user,
								props.messageData.channel_id,
								props.messageData.platform,
							)
						"
						>{{ props.messageData.user.displayName }}</a
					>
				</template>
				<template #ACTION>
					<strong>{{ props.messageData.actionName }}</strong>
				</template>
			</i18n-t>

			<ToggleBlock
				class="inputs"
				:icons="['user']"
				:title="t('chat.stream_socket.inputs', { COUNT: props.messageData.inputs.length })"
				:open="false"
				small
				v-if="props.messageData.inputs?.length > 0"
			>
				<template v-for="(input, index) in props.messageData.inputs" :key="index">
					<div class="quote" v-if="input.value">
						<div class="label" v-if="input.id">{{ input.id }}</div>
						<template v-if="input.type === 'boolean'">{{
							t(input.value === "true" ? "global.yes" : "global.no")
						}}</template>
						<template v-else>
							<span
								class="color"
								v-if="input.type === 'color'"
								:style="{ backgroundColor: input.value }"
							></span
							>{{ input.value }}
						</template>
					</div>
				</template>
			</ToggleBlock>
		</div>

		<div class="points" v-if="props.messageData.points">
			<Icon name="coin" />
			<strong>{{ props.messageData.points }}</strong>
		</div>
	</div>
</template>

<script setup lang="ts">
import { useChatMessage } from "@/composables/useChatMessage";
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import { useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import Icon from "../Icon.vue";
import ToggleBlock from "../ToggleBlock.vue";

const props = defineProps<{
	messageData: TwitchatDataTypes.MessageStreamSocketActionData;
	lightMode?: boolean;
	contextMenuOff?: boolean;
}>();

const emit = defineEmits<{
	onRead: [message: TwitchatDataTypes.ChatMessageTypes, e: MouseEvent];
}>();

const { t } = useI18n();
const rootEl = useTemplateRef("rootEl");

const { onContextMenu, openUserCard, getProfilePage } = useChatMessage(props, emit, rootEl);
</script>

<style scoped lang="less">
.chatstreamsocketaction {
	.holder {
		flex-grow: 1;
		min-width: 0;
	}
	.quote {
		margin-top: 0.5em;
		overflow-wrap: anywhere;
		.label {
			font-size: 0.8em;
			font-style: normal;
			font-weight: bold;
			opacity: 0.7;
			margin-bottom: 0.25em;
		}
		.color {
			display: inline-block;
			border: 1px solid var(--color-text-fade);
			width: 1em;
			height: 1em;
			margin-right: 0.5em;
			border-radius: 0.25em;
			vertical-align: middle;
		}
	}
	.points {
		gap: 0.25em;
		display: flex;
		flex-direction: row;
		align-items: flex-start;
		font-size: 1.25em;
		flex-shrink: 0;
		.icon {
			height: 1em;
		}
	}

	.inputs {
		margin-top: 0.25em;
	}
}
</style>
