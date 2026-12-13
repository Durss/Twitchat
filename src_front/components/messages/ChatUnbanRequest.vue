<template>
	<div
		:class="classes"
		@contextmenu="onContextMenu($event, props.messageData, rootEl!)"
		ref="rootEl"
	>
		<Icon name="unbanRequest" alt="notice" class="icon" />

		<div class="wrapper">
			<div class="content">
				<i18n-t scope="global" tag="span" :keypath="label">
					<template #USER>
						<a
							class="userlink"
							@click="
								openUserCard(props.messageData.user, props.messageData.channel_id)
							"
							>{{ props.messageData.user.displayName }}</a
						>
					</template>
					<template #MODERATOR>
						<a
							class="userlink"
							v-if="props.messageData.moderator"
							@click="
								openUserCard(
									props.messageData.moderator!,
									props.messageData.channel_id,
								)
							"
							>{{ props.messageData.moderator.displayName }}</a
						>
					</template>
				</i18n-t>

				<template v-if="props.messageData.message">
					<div class="quote" @click.stop="censor = false">
						<span class="censorHolder">
							<span class="label">{{ props.messageData.message }}</span>
							<Icon name="show" />
						</span>
					</div>
					<div class="warning" v-if="props.messageData.isFlagByAutomod">
						<Icon name="alert" />{{ t("chat.unban_request.automod") }}
					</div>
				</template>
			</div>
			<div class="ctas">
				<TTButton
					@click="openDashboard"
					icon="newtab"
					light
					:alert="props.messageData.accepted !== true"
					small
					>{{ t("chat.unban_request.unban_requests_bt") }}</TTButton
				>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { useChatMessage } from "@/composables/useChatMessage";
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import { computed, onBeforeMount, ref, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import Icon from "../Icon.vue";
import TTButton from "../TTButton.vue";
import { storeUsers as useStoreUsers } from "@/store/users/storeUsers.js";

const props = defineProps<{
	messageData: TwitchatDataTypes.MessageUnbanRequestData;
	lightMode?: boolean;
	contextMenuOff?: boolean;
}>();
const emit = defineEmits<{
	onRead: [message: TwitchatDataTypes.ChatMessageTypes, e: MouseEvent];
}>();

const { t } = useI18n();
const storeUsers = useStoreUsers();
const rootEl = useTemplateRef("rootEl");
const { onContextMenu, openUserCard } = useChatMessage(props, emit, rootEl);

const label = ref("");
const censor = ref(false);

const classes = computed((): string[] => {
	let res: string[] = ["chatunbanrequest", "chatMessage", "highlight"];
	if (props.messageData.accepted === true) res.push("success");
	else res.push("error");
	if (censor.value) res.push("censor");
	return res;
});

onBeforeMount(() => {
	if (props.messageData.isResolve) {
		label.value = props.messageData.accepted
			? "chat.unban_request.accepted"
			: "chat.unban_request.refused";
	} else {
		label.value = "chat.unban_request.request";
		censor.value = true;
	}
});

function openDashboard(): void {
	storeUsers.getUserFrom(
		props.messageData.platform,
		props.messageData.channel_id,
		props.messageData.channel_id,
		undefined,
		undefined,
		(user) => {
			let params = `scrollbars=yes,resizable=yes,status=no,location=no,toolbar=no,menubar=no,
			width=545,height=${Math.min(650, screen.availHeight)},left=0,top=0`;
			const url =
				"https://dashboard.twitch.tv/popout/u/" +
				user.login +
				"/stream-manager/unban-requests";
			try {
				window.open(url, "unbanRequestsPage", params);
			} catch (error) {
				//Ignore it
			}
		},
	);
}
</script>

<style scoped lang="less">
.chatunbanrequest {
	.quote {
		cursor: pointer;
		transition: filter 0.25s;
	}

	.wrapper {
		gap: 0.5em;
		display: flex;
		flex-direction: row;
		flex: 1;
		flex-wrap: wrap;
		.content {
			flex: 1;
			flex-basis: 200px;
		}
		.ctas {
			flex-shrink: 0;
			align-self: center;
		}
	}

	&.censor {
		.censorHolder {
			.label {
				filter: blur(6px);
			}
			&:hover {
				.label {
					filter: blur(2px);
				}
			}

			.icon {
				display: inline-block;
			}
		}
	}

	.censorHolder {
		position: relative;
		display: inline-block;

		.icon {
			display: none;
			position: absolute;
			top: 50%;
			left: 50%;
			transform: translate(-50%, -50%);
			height: 1em;
		}
	}

	.warning {
		color: var(--color-light);
		font-weight: normal;
		padding: 0.25em 0.5em;
		background-color: var(--color-alert-fade);
		border-radius: var(--border-radius);
		.icon {
			height: 1em;
			margin-right: 0.5em;
		}
	}
}
</style>
