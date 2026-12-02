<template>
	<div class="chattipandtrickad" @contextmenu="onRightClick($event)">
		<div v-if="tipIndex === 0" class="entry">
			<Icon name="obs" alt="elgato" class="icon" theme="light" />
			<h1>{{ t("tips.alerts.title") }}</h1>
			<div>{{ t("tips.alerts.info_1") }}</div>
			<TTButton
				primary
				light
				@click="openParamPage(TwitchatDataTypes.ParameterPages.TRIGGERS)"
				>{{ t("tips.tryBt") }}</TTButton
			>
		</div>

		<div v-if="tipIndex === 1" class="entry">
			<Icon name="elgato" alt="elgato" class="icon" theme="light" />
			<h1>{{ t("tips.streamdeck.title") }}</h1>
			<div>{{ t("tips.streamdeck.info_1") }}</div>
			<div>{{ t("tips.streamdeck.info_2") }}</div>
			<TTButton
				primary
				light
				@click="
					openParamPage(
						TwitchatDataTypes.ParameterPages.CONNECTIONS,
						TwitchatDataTypes.ParamDeepSections.STREAMDECK,
					)
				"
				>{{ t("tips.tryBt") }}</TTButton
			>
		</div>

		<div v-if="tipIndex === 2" class="entry">
			<Icon name="raid" alt="raid" class="icon" theme="light" />
			<h1>{{ t("tips.obs_stop.title") }}</h1>
			<div>{{ t("tips.obs_stop.info_1") }}</div>
			<TTButton primary light @click="openParamItem('features.stopStreamOnRaid')">{{
				t("tips.tryBt")
			}}</TTButton>
		</div>

		<div v-if="tipIndex === 3" class="entry">
			<Icon name="bingo" alt="bingo" class="icon" theme="light" />
			<h1>{{ t("tips.bingo.title") }}</h1>
			<div>{{ t("tips.bingo.info_1") }}</div>
			<TTButton primary light @click="openModal('bingo')">{{ t("tips.tryBt") }}</TTButton>
		</div>

		<div v-if="tipIndex === 4" class="entry">
			<Icon name="ticket" alt="raffle" class="icon" theme="light" />
			<h1>{{ t("tips.raffle.title") }}</h1>
			<div>{{ t("tips.raffle.info_1") }}</div>
			<div>{{ t("tips.raffle.info_2") }}</div>
			<TTButton primary light @click="openModal('raffle')">{{ t("tips.tryBt") }}</TTButton>
		</div>

		<div v-if="tipIndex === 5" class="entry">
			<Icon name="obs" alt="obs" class="icon" theme="light" />
			<h1>{{ t("tips.obs.title") }}</h1>
			<div>{{ t("tips.obs.info_1") }}</div>
			<div>{{ t("tips.obs.info_2") }}</div>
			<TTButton
				primary
				light
				@click="
					openParamPage(
						TwitchatDataTypes.ParameterPages.CONNECTIONS,
						TwitchatDataTypes.ParamDeepSections.OBS,
					)
				"
				>{{ t("tips.tryBt") }}</TTButton
			>
		</div>

		<div v-if="tipIndex === 6" class="entry">
			<Icon name="api" alt="api" class="icon" theme="light" />
			<h1>{{ t("tips.api.title") }}</h1>
			<div>{{ t("tips.api.info_1") }}</div>
			<div>{{ t("tips.api.info_2") }}</div>
			<TTButton
				primary
				light
				@click="
					openParamPage(
						TwitchatDataTypes.ParameterPages.CONNECTIONS,
						TwitchatDataTypes.ParamDeepSections.TWITCHAT_API,
					)
				"
				>{{ t("tips.tryBt") }}</TTButton
			>
			<TTButton
				primary
				light
				icon="github"
				href="https://github.com/Durss/Twitchat/blob/main/PUBLIC_API.md"
				target="_blank"
				type="link"
				>{{ t("tips.api.readBt") }}</TTButton
			>
		</div>

		<div v-if="tipIndex === 7" class="entry">
			<Icon name="music" alt="music" class="icon" theme="light" />
			<h1>{{ t("tips.music.title") }}</h1>
			<div v-html="t('tips.music.info_1')"></div>
			<div>{{ t("tips.music.info_2") }}</div>
			<TTButton
				primary
				light
				@click="
					openParamPage(
						TwitchatDataTypes.ParameterPages.CONNECTIONS,
						TwitchatDataTypes.ParamDeepSections.SPOTIFY,
					)
				"
				>{{ t("tips.tryBt") }}</TTButton
			>
		</div>

		<div v-if="tipIndex === 8" class="entry">
			<Icon name="overlay" alt="overlay" class="icon" theme="light" />
			<h1>{{ t("tips.overlays.title") }}</h1>
			<div v-html="t('tips.overlays.info_1')"></div>
			<div v-html="t('tips.overlays.info_2')"></div>
			<TTButton
				primary
				light
				@click="openParamPage(TwitchatDataTypes.ParameterPages.OVERLAYS)"
				>{{ t("tips.tryBt") }}</TTButton
			>
		</div>

		<div v-if="tipIndex === 9" class="entry">
			<Icon name="countdown" alt="timer" class="icon" theme="light" />
			<h1>{{ t("tips.countdown.title") }}</h1>
			<i18n-t scope="global" tag="div" keypath="tips.countdown.info_1">
				<template #CMD1><mark class="cmd">/timerStart</mark></template>
				<template #CMD2><mark class="cmd">/countdown</mark></template>
			</i18n-t>
			<TTButton primary light icon="countdown" @click="openModal('timer')">{{
				t("tips.tryBt")
			}}</TTButton>
		</div>

		<div v-if="tipIndex === 10" class="entry">
			<Icon name="obs" alt="obs dock" class="icon" theme="light" />
			<h1>{{ t("tips.dock.title") }}</h1>
			<div v-html="t('tips.dock.info_1')"></div>
			<div v-html="t('tips.dock.info_2')"></div>
			<img src="@/assets/img/obs_dock.png" alt="obs dock screen" />
		</div>

		<div v-if="tipIndex === 11" class="entry">
			<Icon name="highlight" alt="chat highlight" class="icon" theme="light" />
			<h1>{{ t("tips.highlight.title") }}</h1>
			<div>{{ t("tips.highlight.info") }}</div>

			<a class="demo" href="https://www.youtube.com/watch?v=Yv3ACHtNj3Q" target="_blank"
				><img src="@/assets/img/param_examples/chatHighlightVideo.jpg" class="cover"
			/></a>

			<TTButton
				primary
				light
				@click="
					openParamPage(
						TwitchatDataTypes.ParameterPages.OVERLAYS,
						TwitchatDataTypes.ParamDeepSections.HIGHLIGHT,
					)
				"
				icon="overlay"
				>{{ t("tips.highlight.config_overlayBt") }}</TTButton
			>
		</div>

		<div v-if="tipIndex === 12" class="entry">
			<Icon name="quiz" alt="quiz" class="icon" theme="light" />
			<h1>{{ t("tips.quiz.title") }}</h1>
			<div v-html="t('tips.quiz.info')" />

			<TTButton
				primary
				light
				@click="
					openParamPage(
						TwitchatDataTypes.ParameterPages.OVERLAYS,
						TwitchatDataTypes.ParamDeepSections.QUIZ,
					)
				"
				icon="overlay"
				>{{ t("tips.quiz.createBt") }}</TTButton
			>
		</div>

		<div v-if="tipIndex === 13" class="entry">
			<Icon name="bluesky" alt="bluesky" class="icon" theme="light" />
			<h1>{{ t("tips.bluesky.title") }}</h1>
			<div v-html="t('tips.bluesky.info')" />

			<TTButton
				primary
				light
				@click="
					openParamPage(
						TwitchatDataTypes.ParameterPages.CONNECTIONS,
						TwitchatDataTypes.ParamDeepSections.BLUESKY,
					)
				"
				>{{ t("tips.bluesky.connectBt") }}</TTButton
			>
		</div>

		<div v-if="tipIndex === 14" class="entry">
			<Icon name="fear" alt="jump scare" class="icon" theme="light" />
			<h1>{{ t("tips.jumpscare.title") }}</h1>
			<i18n-t scope="global" tag="div" keypath="tips.jumpscare.info_1">
				<template #ICON><Icon name="fear" class="icon inlineIcon" /></template>
			</i18n-t>

			<RewardListItem class="reward" :reward="fakeReward" :manageable="true" inert />
			<TTButton primary light @click="storeParams.openPanel('rewards')">{{
				t("tips.tryBt")
			}}</TTButton>
		</div>

		<div v-if="tipIndex === 15" class="entry">
			<Icon name="edit" alt="stream title" class="icon" theme="light" />
			<h1>{{ t("tips.title_affix.title") }}</h1>
			<div>{{ t("tips.title_affix.info") }}</div>
			<TTButton primary light @click="openModal('streamInfo')">{{
				t("tips.tryBt")
			}}</TTButton>
		</div>

		<div v-if="tipIndex === 16" class="entry">
			<Icon name="chatCommand" alt="chat commands" class="icon" theme="light" />
			<h1>{{ t("tips.chat_commands.title") }}</h1>
			<div v-html="t('tips.chat_commands.info_1')" />
			<i18n-t scope="global" tag="div" keypath="tips.chat_commands.info_2">
				<template #CMD
					><mark class="cmd">{{ MANAGE_CMD }}</mark></template
				>
			</i18n-t>
			<TTButton
				primary
				light
				@click="openParamPage(TwitchatDataTypes.ParameterPages.CHAT_COMMANDS)"
				>{{ t("tips.tryBt") }}</TTButton
			>
		</div>

		<div v-if="tipIndex === 17" class="entry">
			<Icon name="click" alt="clickable areas" class="icon" theme="light" />
			<h1>{{ t("tips.clickable_areas.title") }}</h1>
			<div v-html="t('tips.clickable_areas.info_1')" />
			<div>{{ t("tips.clickable_areas.info_2") }}</div>
			<TTButton
				primary
				light
				@click="
					openParamPage(
						TwitchatDataTypes.ParameterPages.OVERLAYS,
						TwitchatDataTypes.ParamDeepSections.CLICKABLE_AREAS,
					)
				"
				>{{ t("tips.tryBt") }}</TTButton
			>
		</div>

		<div v-if="tipIndex === 18" class="entry">
			<Icon name="bingo_grid" alt="bingo grid" class="icon" theme="light" />
			<h1>{{ t("tips.bingo_grid.title") }}</h1>
			<div>{{ t("tips.bingo_grid.info_1") }}</div>
			<div v-html="t('tips.bingo_grid.info_2')" />
			<TTButton
				primary
				light
				@click="
					openParamPage(
						TwitchatDataTypes.ParameterPages.OVERLAYS,
						TwitchatDataTypes.ParamDeepSections.BINGO_GRID,
					)
				"
				>{{ t("tips.tryBt") }}</TTButton
			>
		</div>

		<div v-if="tipIndex === 19" class="entry">
			<Icon name="share" alt="share" class="icon" theme="light" />
			<h1>{{ t("tips.bingo_grid_share.title") }}</h1>
			<div>{{ t("tips.bingo_grid_share.info_1") }}</div>
			<TTButton
				premium
				icon="premium"
				@click="
					openParamPage(
						TwitchatDataTypes.ParameterPages.OVERLAYS,
						TwitchatDataTypes.ParamDeepSections.BINGO_GRID,
					)
				"
				>{{ t("tips.tryBt") }}</TTButton
			>
		</div>

		<div v-if="tipIndex === 20" class="entry">
			<Icon name="meldStudio" alt="meld studio" class="icon" theme="light" />
			<h1>{{ t("tips.meld_studio.title") }}</h1>
			<div v-html="t('tips.meld_studio.info_1')" />
			<TTButton
				primary
				light
				icon="meldStudio"
				@click="
					openParamPage(
						TwitchatDataTypes.ParameterPages.CONNECTIONS,
						TwitchatDataTypes.ParamDeepSections.MELD_STUDIO,
					)
				"
				>{{ t("tips.meld_studio.connectBt") }}</TTButton
			>
		</div>

		<div v-if="tipIndex === 21" class="entry">
			<Icon name="streamloots" alt="streamloots" class="icon" theme="light" />
			<h1>{{ t("tips.streamloots.title") }}</h1>
			<div v-html="t('tips.streamloots.info_1')" />
			<div>{{ t("tips.streamloots.info_2") }}</div>
			<TTButton
				primary
				light
				icon="streamloots"
				@click="
					openParamPage(
						TwitchatDataTypes.ParameterPages.CONNECTIONS,
						TwitchatDataTypes.ParamDeepSections.STREAMLOOTS,
					)
				"
				>{{ t("tips.streamloots.connectBt") }}</TTButton
			>
		</div>
	</div>
</template>

<script setup lang="ts">
import { MANAGE_CMD } from "@/store/chat_commands/storeChatCommands";
import { storeParams as useStoreParams } from "@/store/params/storeParams";
import { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import Icon from "../Icon.vue";
import TTButton from "../TTButton.vue";
import type { TwitchDataTypes } from "@/types/twitch/TwitchDataTypes.js";
import RewardListItem from "../chatform/RewardListItem.vue";
import { asset } from "@/composables/useAsset.js";

const { t } = useI18n();
const storeParams = useStoreParams();

const maxIndex = 21;
const tipIndex = ref(Math.floor(Math.random() * (maxIndex + 1)));
//tipIndex.value = maxIndex;

function openModal(modal: TwitchatDataTypes.ModalTypes): void {
	storeParams.openModal(modal);
}

function openParamItem(paramPath: string): void {
	storeParams.searchParamByPath(paramPath);
}

function openParamPage(
	page: TwitchatDataTypes.ParameterPagesStringType,
	subContent?: TwitchatDataTypes.ParamDeepSectionsStringType,
): void {
	storeParams.openParamsPage(page, subContent);
}

function onRightClick(e: MouseEvent): void {
	if (e.ctrlKey || e.metaKey) {
		e.preventDefault();
		tipIndex.value = (tipIndex.value + 1) % (maxIndex + 1);
	}
}

const defaultRewardImg = asset().getAsset("icons/channelPoints.svg");
const fakeReward: TwitchDataTypes.Reward = {
	background_color: "#00000090",
	broadcaster_id: "",
	broadcaster_login: "",
	broadcaster_name: "",
	cost: 666,
	id: "",
	is_enabled: true,
	is_in_stock: true,
	is_paused: false,
	is_user_input_required: false,
	global_cooldown_setting: { is_enabled: false, global_cooldown_seconds: 0 },
	max_per_user_per_stream_setting: { is_enabled: false, max_per_user_per_stream: 0 },
	max_per_stream_setting: { is_enabled: false, max_per_stream: 0 },
	should_redemptions_skip_request_queue: false,
	title: "HEY 😠 !!!",
	prompt: "",
	default_image: {
		url_1x: defaultRewardImg,
		url_2x: defaultRewardImg,
		url_4x: defaultRewardImg,
	},
};
</script>

<style scoped lang="less">
.chattipandtrickad {
	h1 {
		line-height: 1.1em;
	}
	.entry {
		gap: 0.5em;
		display: flex;
		flex-direction: column;
		align-items: center;
		text-wrap: balance;
		.icon {
			height: 4em;
			width: 4em;
			max-width: 100%;
			margin-bottom: 0.5em;
			&.inlineIcon {
				height: 1em;
				width: auto;
				margin: 0;
				vertical-align: middle;
			}
		}

		.demo {
			display: block;
			.cover {
				margin: auto;
				display: block;
				max-height: 150px;
				aspect-ratio: 16 / 9;
				border-radius: 0.5em;
			}
		}

		.or {
			text-transform: uppercase;
		}
		.button {
			font-size: 1rem;
		}
	}

	.reward {
		background-color: var(--color-dark-fade);
		width: 100px;
		:deep(.jumpscare) {
			outline: 2px solid red;
			padding: 0.25em 0.5em;
			border-radius: 0.25em;
		}
	}
}
</style>
