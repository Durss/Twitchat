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
		<Icon name="sub" class="noticeIcon" />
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
					><strong>{{ formatedDuration(message.months) }}</strong>
					<i v-if="message.months > 12"
						>&nbsp;({{
							t(
								"chat.subscription.duration_months",
								{ COUNT: message.months },
								message.months,
							)
						}})</i
					></template
				>
			</i18n-t>
		</span>
	</span>

	<span v-else-if="message.kind == 'follow'" class="homechatmessage notice">
		<Icon name="follow" class="noticeIcon followIcon" />
		<i18n-t scope="global" keypath="chat.follow" tag="span">
			<template #USER
				><strong class="userlink">{{ message.user.name }}</strong></template
			>
		</i18n-t>
	</span>

	<span v-else-if="message.kind == 'raid'" class="homechatmessage notice streamNotice">
		<Icon name="raid" class="noticeIcon raidIcon" />
		<span class="noticeText">
			<i18n-t scope="global" keypath="chat.raid.text" tag="span" :plural="message.viewers">
				<template #USER
					><strong class="userlink">{{ message.user.name }}</strong></template
				>
				<template #COUNT
					><strong>{{ message.viewers }}</strong></template
				>
			</i18n-t>
			<span class="streamInfo">
				<span class="quote">
					<span>{{ message.stream.title }}</span>
					<span class="details">
						<span class="tag">{{ message.stream.category }}</span>
						<span class="tag"><Icon name="timer" />{{ streamDuration }}</span>
					</span>
				</span>
				<TTButton class="soButton" small icon="shoutout" disabled>{{
					t("chat.soBt")
				}}</TTButton>
			</span>
		</span>
	</span>

	<span
		v-else-if="message.kind == 'poll' || message.kind == 'prediction'"
		class="homechatmessage notice pollResult"
	>
		<Icon :name="message.kind" class="noticeIcon" />
		<span class="content">
			<span class="title">{{ message.title }}</span>
			<span class="choices">
				<span
					v-for="(c, index) in choices"
					:key="index"
					class="choice"
					:class="{ winner: c.winner }"
				>
					<span class="infos">
						<Icon class="check" name="checkmark" />
						<span class="label">{{ c.label }}</span>
						<span class="details">
							<span class="percent">{{ c.percent }}%</span>
							<span class="users"
								><Icon class="icon" name="user" />{{ c.voters }}</span
							>
							<span v-if="c.points != undefined" class="points"
								><Icon class="icon" name="channelPoints" />{{
									c.points.toLocaleString()
								}}</span
							>
						</span>
					</span>
					<span class="bar" :style="{ backgroundSize: c.percent + '% 100%' }"></span>
				</span>
			</span>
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
import TTButton from "../TTButton.vue";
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

const followColor = computed(() => (StoreProxy.common.theme == "dark" ? "#ff38db" : "#c516a5"));
const raidColor = computed(() => (StoreProxy.common.theme == "dark" ? "#ebeb00" : "#949400"));

const streamDuration = computed(() =>
	props.message.kind == "raid" ? Utils.formatDuration(props.message.stream.duration) : "",
);

interface ResultChoice {
	label: string;
	percent: number;
	voters: number;
	points?: number;
	winner: boolean;
}

/**
 * Poll/prediction results
 */
const choices = computed((): ResultChoice[] => {
	const m = props.message;
	if (m.kind == "poll") {
		const total = Math.max(
			1,
			m.choices.reduce((sum, c) => sum + c.votes, 0),
		);
		const max = Math.max(...m.choices.map((c) => c.votes));
		return m.choices.map((c) => ({
			label: c.label,
			percent: Math.round((c.votes / total) * 100),
			voters: c.votes,
			winner: c.votes == max,
		}));
	}
	if (m.kind == "prediction") {
		const total = Math.max(
			1,
			m.outcomes.reduce((sum, o) => sum + o.votes, 0),
		);
		return m.outcomes.map((o, index) => ({
			label: o.label,
			percent: Math.round((o.votes / total) * 100),
			voters: o.voters,
			points: o.votes,
			winner: index == m.winnerIndex,
		}));
	}
	return [];
});

const accountAge = computed(() => {
	if (props.message.kind != "chat" || !props.message.user.createdAt) return "";
	return Utils.elapsedDuration(props.message.user.createdAt);
});

/**
 * Formats a months count as "2 years and 1 month"
 */
function formatedDuration(months: number): string {
	months ||= 1;
	const years = Math.floor(months / 12);
	months = months - years * 12;
	const chunks: string[] = [];
	if (years > 0) {
		chunks.push(t("chat.subscription.duration_years", { COUNT: years }, years));
	}
	if (months > 0) {
		chunks.push(t("chat.subscription.duration_months", { COUNT: months }, months));
	}
	return chunks.join(" " + t("global.and") + " ");
}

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
		.noticeIcon {
			flex-shrink: 0;
			align-self: flex-start;
			width: 1.25em;
			height: 1.25em;
			margin-right: 0.25em;
			color: var(--color-twitch);
		}
		.followIcon {
			color: v-bind(followColor);
		}
		.raidIcon {
			color: v-bind(raidColor);
		}
		.userlink {
			color: var(--color-secondary);
			white-space: nowrap;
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

	&.streamNotice .noticeText {
		flex-grow: 1;
		min-width: 0;
	}
	.streamInfo {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5em 1em;
		.quote {
			flex: 1 1 14em;
		}
		.details {
			display: flex;
			flex-wrap: wrap;
			gap: 0.5em;
			margin-top: 0.5em;
		}
		.tag {
			display: flex;
			align-items: center;
			gap: 0.5em;
			padding: 0.15em 0.75em;
			border-radius: var(--border-radius);
			background-color: var(--background-color-fadest);
			color: var(--color-text);
			font-size: 0.9em;
			font-style: normal;
			.icon {
				height: 1em;
			}
		}
		.soButton {
			flex-shrink: 0;
			margin: auto;
		}
	}

	// The rest comes from the global .pollResult styles, written for divs
	&.pollResult .title {
		display: block;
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
