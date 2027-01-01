<template>
	<div class="pollstate gameStateWindow">
		<template v-for="(poll, pollIndex) in polls" :key="poll.id">
			<div class="head">
				<h1 class="title">
					<Icon name="poll" />
					{{ poll.title }}
					<Icon
						class="platform"
						:theme="poll.platform"
						:name="poll.platform"
						v-if="poll.platform != 'twitch' || polls.length > 1"
						v-tooltip="getPollStreamTitle(poll)"
					/>
				</h1>
				<ProgressBar
					v-if="poll.duration_s > 0"
					class="progress"
					secondary
					:startedAt="poll.started_at"
					:duration="poll.duration_s * 1000"
				/>
				<slot v-if="pollIndex === 0" />
			</div>

			<div class="body">
				<div class="choices">
					<div
						v-for="(c, index) in poll.choices"
						:key="index"
						:style="getAnswerStyles(poll, c)"
						:class="getAnswerClasses(poll, c)"
					>
						<div>{{ c.label }}</div>
						<div>{{ getPercent(poll, c) }}% ({{ c.votes }})</div>
					</div>
				</div>

				<i18n-t
					class="creator"
					scope="global"
					tag="div"
					keypath="poll.form.created_by"
					v-if="poll.creator && poll.creator.id != me.id"
				>
					<template #USER>
						<a class="userlink" @click.stop="openUserCard(poll.creator)">{{
							poll.creator.displayName
						}}</a>
					</template>
				</i18n-t>

				<div class="actions" v-if="storePoll.canEndPoll(poll)">
					<TTButton
						alert
						@click="endPoll(poll)"
						:loading="endingPollIds[poll.id] === true"
						>{{ $t("poll.state.endBt") }}</TTButton
					>
				</div>

				<OverlayPresenceChecker
					v-if="pollIndex === polls.length - 1"
					:overlayName="$t('poll.state.overlay_name')"
					:overlayType="'polls'"
				/>
			</div>
		</template>
	</div>
</template>

<script setup lang="ts">
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useConfirm } from "@/composables/useConfirm";
import { storeAuth as useStoreAuth } from "@/store/auth/storeAuth";
import { storeCommon as useStoreCommon } from "@/store/common/storeCommon";
import { storePoll as useStorePoll } from "@/store/poll/storePoll";
import { storeUsers as useStoreUsers } from "@/store/users/storeUsers";
import TTButton from "../TTButton.vue";
import ProgressBar from "../ProgressBar.vue";
import Icon from "../Icon.vue";
import OverlayPresenceChecker from "./OverlayPresenceChecker.vue";
import YoutubeHelper from "@/utils/youtube/YoutubeHelper.js";
import { storeStream as useStoreStream } from "@/store/stream/storeStream.js";

const { t } = useI18n();
const { confirm } = useConfirm();
const storeAuth = useStoreAuth();
const storeCommon = useStoreCommon();
const storePoll = useStorePoll();
const storeUsers = useStoreUsers();
const storeStream = useStoreStream();

const endingPollIds = ref<{ [pollId: string]: boolean }>({});

const polls = computed<TwitchatDataTypes.MessagePollData[]>(() =>
	storePoll.activePolls.filter((v) => v.isFake !== true).reverse(),
);

const me = computed<TwitchatDataTypes.TwitchatUser>(() => storeAuth.twitch.user);

function getPollStreamTitle(poll: TwitchatDataTypes.MessagePollData): string {
	if (poll.platform == "twitch") {
		return storeStream.currentStreamInfo[poll.channel_id]?.title || "";
	} else if (poll.platform == "youtube") {
		return YoutubeHelper.instance.getLiveFromPollId(poll.id)?.snippet.title || "";
	}
	return "";
}

function getPercent(
	poll: TwitchatDataTypes.MessagePollData,
	c: TwitchatDataTypes.MessagePollDataChoice,
): number {
	let totalVotes = 0;
	for (let i = 0; i < poll.choices.length; i++) {
		totalVotes += poll.choices[i]!.votes;
	}
	return Math.round((c.votes / Math.max(1, totalVotes)) * 100);
}

function getAnswerStyles(
	poll: TwitchatDataTypes.MessagePollData,
	c: TwitchatDataTypes.MessagePollDataChoice,
): { [key: string]: string } {
	let res: { [key: string]: string } = {};
	res.backgroundSize = `${getPercent(poll, c)}% 100%`;
	return res;
}

function getAnswerClasses(
	poll: TwitchatDataTypes.MessagePollData,
	c: TwitchatDataTypes.MessagePollDataChoice,
): string[] {
	let res: string[] = ["choice"];

	let max = 0;
	poll.choices.forEach((v) => {
		max = Math.max(max, v.votes);
	});
	if (c.votes == max) res.push("win");
	else res.push("lose");

	return res;
}

function endPoll(poll: TwitchatDataTypes.MessagePollData): void {
	endingPollIds.value[poll.id] = true;

	confirm(t("poll.state.closeConfirm.title"), t("poll.state.closeConfirm.message"))
		.then(async () => {
			try {
				await storePoll.endPoll(poll);
			} catch (error) {
				storeCommon.alert("An error occurred while deleting the poll");
			}
			delete endingPollIds.value[poll.id];
		})
		.catch(() => {
			delete endingPollIds.value[poll.id];
		});
}

function openUserCard(user: TwitchatDataTypes.TwitchatUser): void {
	storeUsers.openUserCard(user);
}
</script>

<style scoped lang="less">
.pollstate {
	.creator {
		font-size: 0.8em;
		text-align: center;
		width: calc(100% - 1em - 10px);
		font-style: italic;
	}

	.choices {
		align-self: stretch;
		.choice {
			.emboss();
			display: flex;
			flex-direction: row;
			border-radius: var(--border-radius);
			padding: 0.25em 0.5em;
			font-size: 1em;
			background-color: var(--color-dark-fadest);
			transition: background-size 0.2s;
			justify-content: space-between;
			background-repeat: no-repeat;
			&:not(:last-child) {
				margin-bottom: 5px;
			}

			&.win {
				@c: var(--color-secondary-fade);
				background-image: linear-gradient(to right, @c 100%, @c 100%);
			}

			&.lose {
				@c: var(--color-secondary-fade);
				background-image: linear-gradient(to right, @c 100%, @c 100%);
			}
		}
	}

	.head:not(:first-child) {
		box-shadow: none;
	}
}
</style>
