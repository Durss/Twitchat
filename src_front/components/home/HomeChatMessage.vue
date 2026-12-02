<template>
	<span v-if="message.kind == 'chat'" class="homechatmessage">
		<span
			v-if="message.firstTime"
			class="infoBadge"
			v-tooltip="t('chat.custom_badge.tooltip.firstTimeChatter')"
			><Icon name="firstTime" />{{ t("chat.custom_badge.label.firstTimeChatter") }}</span
		><span
			v-else-if="message.firstToday"
			class="infoBadge"
			v-tooltip="t('chat.custom_badge.tooltip.firstToday')"
			><Icon name="hand" />{{ t("chat.custom_badge.label.firstToday") }}</span
		><span
			v-if="accountAge"
			class="infoBadge recentAccount"
			v-tooltip="t('chat.custom_badge.tooltip.new_account', { DURATION: accountAge })"
			><Icon name="alert" />{{ accountAge }}</span
		><span v-if="message.user.broadcaster" class="badge broadcaster"
			><Icon name="broadcaster" /></span
		><span v-if="message.user.mod" class="badge mod"><Icon name="mod" /></span
		><strong
			class="user"
			:class="{ unavailable: !lightMode }"
			:style="{ color: userColor(message.user) }"
			>{{ message.user.name }}: </strong
		><span v-if="message.spoiler" class="spoilerText" tabindex="0">{{ text }}</span
		><template v-else>{{ text }}</template>
	</span>

	<span v-else-if="message.kind == 'sub'" class="homechatmessage notice">
		<Icon name="sub" class="subIcon" />
		<span class="noticeText">
			<i18n-t scope="global" keypath="chat.subscription.resub" tag="span">
				<template #USER
					><strong :style="{ color: userColor(message.user) }">{{
						message.user.name
					}}</strong></template
				>
				<template #TIER
					><strong>{{ message.tier }}</strong></template
				>
			</i18n-t>
			<i18n-t scope="global" keypath="chat.subscription.sub_duration" tag="span" class="dim">
				<template #COUNT
					><strong>{{
						t(
							"chat.subscription.duration_months",
							{ COUNT: message.months },
							message.months,
						)
					}}</strong></template
				>
			</i18n-t>
		</span>
	</span>

	<span
		v-else-if="message.kind == 'emergency'"
		class="homechatmessage emergencyNotice"
		:class="message.enabled ? 'alert' : 'primary'"
	>
		<Icon name="emergency" />
		<span>{{ t(message.enabled ? "emergency.enabled" : "emergency.disabled") }}</span>
	</span>

	<span v-else class="homechatmessage roomNotice" :class="message.enabled ? 'error' : 'success'">
		<Icon name="follow" />
		<span>{{
			t(message.enabled ? "home.preview.follow_only_on" : "home.preview.follow_only_off")
		}}</span>
	</span>
</template>

<script setup lang="ts">
import StoreProxy from "@/store/StoreProxy";
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import Utils from "@/utils/Utils";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { Entry, PreviewUser } from "./HomeChatPreview.vue";

const props = withDefaults(
	defineProps<{
		message: Entry;
		lightMode?: boolean;
	}>(),
	{ lightMode: false },
);

const { t } = useI18n();

const text = computed(() => {
	if (props.message.kind != "chat") return "";
	return props.message.textKey ? t(props.message.textKey) : (props.message.text ?? "");
});

const accountAge = computed(() => {
	if (props.message.kind != "chat" || !props.message.user.createdAt) return "";
	return Utils.elapsedDuration(props.message.user.createdAt);
});

/**
 * Makes the user's color readable on the current theme
 */
function userColor(user: PreviewUser): string {
	void StoreProxy.common.theme;
	return Utils.getUserColor({ color: user.color } as TwitchatDataTypes.TwitchatUser);
}
</script>

<style scoped lang="less">
.homechatmessage {
	display: block;
	padding: 0.25em;
	border-radius: 0.5em;
	transition: background-color 0.15s;
	&:hover {
		background-color: var(--background-color-fader);
	}

	.user.unavailable {
		cursor: not-allowed;
	}

	.infoBadge {
		display: inline-flex;
		align-items: center;
		gap: 0.25em;
		margin-right: 0.25em;
		padding: 0.1em 0.25em;
		border-radius: 0.25em;
		background-color: var(--color-primary);
		color: var(--color-light);
		vertical-align: middle;
		white-space: nowrap;
		cursor: default;
		.icon {
			height: 0.75em;
		}
		&.recentAccount {
			background-color: var(--color-secondary);
			color: #ffffff;
		}
	}

	.badge {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1em;
		height: 1em;
		margin-right: 0.25em;
		border-radius: 0.1em;
		color: #ffffff;
		vertical-align: middle;
		.icon {
			height: 0.75em;
		}
		&.mod {
			background-color: #00ad03;
		}
		&.broadcaster {
			background-color: #e91916;
		}
	}

	.spoilerText {
		@c1: rgba(128, 128, 128, 0.5);
		@c2: rgba(128, 128, 128, 0.25);
		color: transparent;
		background-color: @c1;
		background-image: repeating-linear-gradient(-45deg, @c1, @c1 0.5em, @c2 0.5em, @c2 1em);
		transition:
			color 0.2s,
			background-color 0.2s;
		&:hover,
		&:focus-visible {
			color: inherit;
			background-color: rgba(128, 128, 128, 0.25);
			background-image: none;
		}
	}

	&.notice {
		display: flex;
		align-items: center;
		background-color: var(--background-color-fadest);
		&:hover {
			background-color: var(--background-color-fader);
		}
		.subIcon {
			align-self: flex-start;
			height: 1.25em;
			margin-right: 0.25em;
			color: var(--color-twitch);
		}
		.noticeText {
			display: flex;
			flex-direction: column;
			gap: 0.25em;
		}
		.dim {
			opacity: 0.8;
		}
	}

	&.emergencyNotice {
		display: flex;
		align-items: center;
		gap: 0.25em;
		color: #ffffff;
		font-weight: 700;
		.icon {
			height: 1.25em;
			flex-shrink: 0;
		}
		&.alert {
			background-color: var(--color-alert);
			&:hover {
				background-color: var(--color-alert-light);
			}
		}
		&.primary {
			background-color: var(--color-primary);
			&:hover {
				background-color: var(--color-primary-light);
			}
		}
	}

	&.roomNotice {
		display: flex;
		align-items: center;
		gap: 0.25em;
		.icon {
			height: 1.25em;
			flex-shrink: 0;
		}
		&.error {
			background-color: var(--color-alert-fadest);
			&:hover {
				background-color: var(--color-alert-fader);
			}
		}
		&.success {
			background-color: var(--color-primary-fadest);
			&:hover {
				background-color: var(--color-primary-fader);
			}
		}
	}
}
</style>
