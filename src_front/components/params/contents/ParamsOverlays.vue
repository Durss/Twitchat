<template>
	<div :class="classes">
		<Icon name="overlay" class="icon" />
		<div class="head" v-if="subContent == null">
			{{ t("overlay.header")
			}}<SearchForm v-if="subContent == null" v-model="search" :debounceDelay="0" />
		</div>

		<div class="card-item alert connectObs" v-if="!exchangeChannelAvailable">
			<i18n-t scope="global" keypath="overlay.connection.title" v-if="!showDockTutorial">
				<template #OBS>
					<TTButton
						icon="obs"
						light
						alert
						small
						@click="storeParams.openParamsPage(contentConnexions, subcontentObs)"
						>{{ t("overlay.connection.obsBt") }}</TTButton
					>
				</template>
				<template #DOCK>
					<TTButton
						icon="twitchat"
						light
						alert
						small
						@click="showDockTutorial = true"
						v-if="!showDockTutorial"
						>{{ t("overlay.connection.dockBt") }}</TTButton
					>
				</template>
			</i18n-t>
			<div v-if="showDockTutorial" class="dockTuto">
				<TTButton
					class="backBt"
					icon="back"
					light
					alert
					small
					@click="showDockTutorial = false"
					v-if="showDockTutorial"
					>{{ t("global.back") }}</TTButton
				>
				<div class="row" v-html="t('overlay.connection.dock_tutorial')"></div>
				<img class="row" src="@/assets/img/obs_dock.png" alt="obs dock screen" />
			</div>
		</div>

		<!-- <div class="card-item primary unified">
			<label for="unified_overlays">{{ $t("overlay.unified") }}</label>
			<input type="text" id="unified_overlays" v-model="overlayUrl">
		</div> -->

		<TransitionGroup name="overlayItem" tag="div" class="list" v-if="subContent == null">
			<button
				class="item"
				key="quiz"
				v-if="matchesSearch('quiz') && storeAuth.featureFlags.includes('quiz')"
				@click="subContent = 'quiz'"
				v-newflag="{ date: $config.NEW_FLAGS_DATE_V17, id: 'params_overlays_quiz' }"
			>
				<img src="@/assets/img/overlays/quiz.jpg" alt="Quiz" />
				<span class="label">{{ getLabel("quiz") }}</span>
				<div class="platform twitchat"><Icon name="twitchat" /></div>
			</button>
			<button
				class="item"
				key="bidwar"
				v-if="matchesSearch('bidwar')"
				@click="subContent = 'bidwar'"
				v-newflag="{ date: $config.NEW_FLAGS_DATE_V17, id: 'params_overlays_bidwar' }"
			>
				<img src="@/assets/img/overlays/bid_war.jpg" alt="Bid war" />
				<span class="label">{{ getLabel("bidwar") }}</span>
				<div class="platform twitchat"><Icon name="twitchat" /></div>
			</button>
			<button
				class="item"
				key="animatedtext"
				v-if="matchesSearch('animatedtext')"
				@click="subContent = 'animatedtext'"
				v-newflag="{ date: 0, id: 'params_overlays_animatedText' }"
			>
				<img src="@/assets/img/overlays/animated_text.jpg" alt="Animated text" />
				<span class="label">{{ getLabel("animatedtext") }}</span>
				<div class="platform twitchat"><Icon name="twitchat" /></div>
			</button>
			<button
				class="item"
				key="customtrain"
				v-if="matchesSearch('customtrain')"
				@click="subContent = 'customtrain'"
				v-newflag="{ date: 0, id: 'params_overlays_customTrain' }"
			>
				<img src="@/assets/img/overlays/custom_train.jpg" alt="Custom train" />
				<span class="label">{{ getLabel("customtrain") }}</span>
				<div class="platform twitchat"><Icon name="twitchat" /></div>
			</button>
			<button
				class="item"
				key="donationgoals"
				v-if="matchesSearch('donationgoals')"
				@click="subContent = 'donationgoals'"
				v-newflag="{
					date: 0,
					id: 'params_overlays_donationgoals',
				}"
			>
				<img src="@/assets/img/overlays/donation_goals.jpg" alt="Goals" />
				<span class="label">{{ getLabel("donationgoals") }}</span>
				<div class="platform twitchat"><Icon name="twitchat" /></div>
			</button>
			<button
				class="item"
				key="bingogrid"
				v-if="matchesSearch('bingogrid') && storeAuth.featureFlags.includes('bingo_grid')"
				@click="subContent = 'bingogrid'"
				v-newflag="{ date: 0, id: 'params_overlays_bingogrid' }"
			>
				<img src="@/assets/img/overlays/bingo_grids.jpg" alt="Bingo grid" />
				<span class="label">{{ getLabel("bingogrid") }}</span>
				<div class="platform twitchat"><Icon name="twitchat" /></div>
			</button>
			<button
				class="item"
				key="polls"
				v-if="isAffiliate && matchesSearch('polls')"
				@click="subContent = 'polls'"
				v-newflag="{ date: 0, id: 'params_overlays_poll' }"
			>
				<img src="@/assets/img/overlays/polls.jpg" alt="Polls" />
				<span class="label">{{ getLabel("polls") }}</span>
				<div class="platform twitch"><Icon name="twitch" /></div>
			</button>
			<button
				class="item"
				key="predictions"
				v-if="isAffiliate && matchesSearch('predictions')"
				@click="subContent = 'predictions'"
				v-newflag="{ date: 0, id: 'params_overlays_prediction' }"
			>
				<img src="@/assets/img/overlays/predictions.jpg" alt="Predictions" />
				<span class="label">{{ getLabel("predictions") }}</span>
				<div class="platform twitch"><Icon name="twitch" /></div>
			</button>
			<button
				class="item"
				key="chatPoll"
				v-if="matchesSearch('chatPoll')"
				@click="subContent = 'chatPoll'"
				v-newflag="{ date: 0, id: 'params_overlays_chatpoll' }"
			>
				<img src="@/assets/img/overlays/chat_poll.jpg" alt="Polls" />
				<span class="label">{{ getLabel("chatPoll") }}</span>
				<div class="platform twitchat"><Icon name="twitchat" /></div>
			</button>
			<button
				class="item"
				key="wheel"
				v-if="matchesSearch('wheel')"
				@click="subContent = 'wheel'"
			>
				<img src="@/assets/img/overlays/raffle.jpg" alt="wheel" />
				<span class="label">{{ getLabel("wheel") }}</span>
				<div class="platform twitchat"><Icon name="twitchat" /></div>
			</button>
			<button
				class="item"
				key="bitswall"
				v-if="matchesSearch('bitswall')"
				@click="subContent = 'bitswall'"
				v-newflag="{ date: 0, id: 'overlay_bitswall' }"
			>
				<img src="@/assets/img/overlays/bits_wall.jpg" alt="Bits wall" />
				<span class="label">{{ getLabel("bitswall") }}</span>
				<div class="platform twitch"><Icon name="twitch" /></div>
			</button>
			<button
				class="item"
				key="credits"
				v-if="matchesSearch('credits')"
				@click="subContent = 'credits'"
				v-newflag="{ date: 0, id: 'overlay_credits' }"
			>
				<img src="@/assets/img/overlays/ending_credits.jpg" alt="Ending Credits" />
				<span class="label">{{ getLabel("credits") }}</span>
				<div class="platform twitchat"><Icon name="twitchat" /></div>
			</button>
			<button
				class="item"
				key="music"
				v-if="matchesSearch('music')"
				@click="subContent = 'music'"
			>
				<img src="@/assets/img/overlays/spotify.jpg" alt="music" />
				<span class="label">{{ getLabel("music") }}</span>
				<div class="platform twitchat"><Icon name="twitchat" /></div>
			</button>
			<button
				class="item"
				key="distort"
				v-if="matchesSearch('distort')"
				@click="subContent = 'distort'"
				v-newflag="{ date: 0, id: 'overlay_distort' }"
			>
				<img
					src="@/assets/img/overlays/interractive_distortions.jpg"
					alt="Interactive distortions"
				/>
				<span class="label">{{ getLabel("distort") }}</span>
				<div class="platform twitchat"><Icon name="twitchat" /></div>
			</button>
			<button
				class="item"
				key="clickableareas"
				v-if="matchesSearch('clickableareas')"
				@click="subContent = 'clickableareas'"
				v-newflag="{ date: $config.NEW_FLAGS_DATE_V17, id: 'overlay_clickableareas' }"
			>
				<img src="@/assets/img/overlays/clickable_areas.jpg" alt="Clickable Areas" />
				<span class="label">{{ getLabel("clickableareas") }}</span>
				<div class="platform twitchat"><Icon name="twitchat" /></div>
			</button>
			<button
				class="item"
				key="adbreak"
				v-if="matchesSearch('adbreak')"
				@click="subContent = 'adbreak'"
				v-newflag="{ date: 0, id: 'overlay_adbreak' }"
			>
				<img src="@/assets/img/overlays/ad_break.jpg" alt="Ad break indicator" />
				<span class="label">{{ getLabel("adbreak") }}</span>
				<div class="platform twitch"><Icon name="twitch" /></div>
			</button>
			<button
				class="item"
				key="chathighlight"
				v-if="matchesSearch('chathighlight')"
				@click="subContent = 'chathighlight'"
			>
				<img src="@/assets/img/overlays/highlights.jpg" alt="Chat highlight" />
				<span class="label">{{ getLabel("chathighlight") }}</span>
				<div class="platform twitchat"><Icon name="twitchat" /></div>
			</button>
			<button
				class="item"
				key="labels"
				v-if="matchesSearch('labels')"
				@click="subContent = 'label'"
				v-newflag="{ date: 0, id: 'params_overlays_labels' }"
			>
				<img src="@/assets/img/overlays/labels.jpg" alt="Labels" />
				<span class="label">{{ getLabel("labels") }}</span>
				<div class="platform twitchat"><Icon name="twitchat" /></div>
			</button>
			<button
				class="item"
				key="counter"
				v-if="matchesSearch('counter')"
				@click="subContent = 'counter'"
			>
				<img src="@/assets/img/overlays/counters.jpg" alt="Counters" />
				<span class="label">{{ getLabel("counter") }}</span>
				<div class="platform twitchat"><Icon name="twitchat" /></div>
			</button>
			<button
				class="item"
				key="timer"
				v-if="matchesSearch('timer')"
				@click="subContent = 'timer'"
				v-newflag="{ date: 0, id: 'params_overlays_timers' }"
			>
				<img src="@/assets/img/overlays/timer.jpg" alt="Timers" />
				<span class="label">{{ getLabel("timer") }}</span>
				<div class="platform twitchat"><Icon name="twitchat" /></div>
			</button>
			<button
				class="item"
				key="ulule"
				v-if="matchesSearch('ulule')"
				@click="subContent = 'ulule'"
			>
				<img src="@/assets/img/overlays/ulule.jpg" alt="Ulule" />
				<span class="label">{{ getLabel("ulule") }}</span>
				<div class="platform twitchat"><Icon name="twitchat" /></div>
			</button>
		</TransitionGroup>

		<div class="content">
			<OverlayParamsCredits
				class="block"
				:open="subContent == 'credits'"
				v-if="subContent == 'credits'"
			/>
			<OverlayParamsBitswall
				class="block"
				:open="subContent == 'bitswall'"
				v-if="subContent == 'bitswall'"
			/>
			<OverlayParamsHeatDistort
				class="block"
				:open="subContent == 'distort'"
				v-if="subContent == 'distort'"
			/>
			<OverlayParamsRaffle
				class="block"
				:open="subContent == 'wheel'"
				v-if="subContent == 'wheel'"
			/>
			<OverlayParamsHighlight
				class="block"
				:open="subContent == 'chathighlight'"
				v-if="subContent == 'chathighlight'"
			/>
			<OverlayParamsSpotify
				class="block"
				:open="subContent == 'music'"
				v-if="subContent == 'music'"
			/>
			<OverlayParamsTimer
				class="block"
				:open="subContent == 'timer'"
				v-if="subContent == 'timer'"
			/>
			<OverlayParamsCounter
				class="block"
				:open="subContent == 'counter'"
				v-if="subContent == 'counter'"
			/>
			<!-- <OverlayParamsTTS class="block"				:open="subContent == 'tts'"				v-if="subContent == 'tts'" /> -->
			<OverlayParamsAdBreak
				class="block"
				:open="subContent == 'adbreak'"
				v-if="subContent == 'adbreak'"
			/>
			<OverlayParamsUlule
				class="block"
				:open="subContent == 'ulule'"
				v-if="subContent == 'ulule'"
			/>
			<OverlayParamsPredictions
				class="block"
				:open="subContent == 'predictions'"
				v-if="subContent == 'predictions'"
			/>
			<OverlayParamsPolls
				class="block"
				:open="subContent == 'polls'"
				v-if="subContent == 'polls'"
			/>
			<OverlayParamsChatPoll
				class="block"
				:open="subContent == 'chatPoll'"
				v-if="subContent == 'chatPoll'"
			/>
			<OverlayParamsBingoGrid
				class="block"
				:open="subContent == 'bingogrid'"
				v-if="subContent == 'bingogrid'"
			/>
			<OverlayParamsLabels
				class="block"
				:open="subContent == 'label'"
				v-if="subContent == 'label'"
			/>
			<OverlayParamsDonationGoal
				class="block"
				:open="subContent == 'donationgoals'"
				v-if="subContent == 'donationgoals'"
			/>
			<OverlayParamsAnimatedText
				class="block"
				:open="subContent == 'animatedtext'"
				v-if="subContent == 'animatedtext'"
			/>
			<OverlayParamsCustomTrain
				class="block"
				:open="subContent == 'customtrain'"
				v-if="subContent == 'customtrain'"
			/>
			<OverlayParamsBidWar
				class="block"
				:open="subContent == 'bidwar'"
				v-if="subContent == 'bidwar'"
			/>
			<OverlayParamsQuiz
				class="block"
				:open="subContent == 'quiz'"
				v-if="subContent == 'quiz'"
			/>
			<OverlayParamsClickableAreas
				class="block"
				:open="subContent == 'clickableareas'"
				v-if="subContent == 'clickableareas'"
			/>
		</div>
	</div>
</template>

<script setup lang="ts">
import { storeAuth as useStoreAuth } from "@/store/auth/storeAuth";
import { storeParams as useStoreParams } from "@/store/params/storeParams";
import { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import Config from "@/utils/Config";
import OBSWebsocket from "@/utils/OBSWebsocket";
import Utils from "@/utils/Utils";
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import TTButton from "../../TTButton.vue";
import SearchForm from "./SearchForm.vue";
import OverlayParamsAdBreak from "./overlays/OverlayParamsAdBreak.vue";
import OverlayParamsAnimatedText from "./overlays/OverlayParamsAnimatedText.vue";
import OverlayParamsBidWar from "./overlays/OverlayParamsBidWar.vue";
import OverlayParamsBingoGrid from "./overlays/OverlayParamsBingoGrid.vue";
import OverlayParamsBitswall from "./overlays/OverlayParamsBitswall.vue";
import OverlayParamsChatPoll from "./overlays/OverlayParamsChatPoll.vue";
import OverlayParamsCounter from "./overlays/OverlayParamsCounter.vue";
import OverlayParamsCredits from "./overlays/OverlayParamsCredits.vue";
import OverlayParamsCustomTrain from "./overlays/OverlayParamsCustomTrain.vue";
import OverlayParamsDonationGoal from "./overlays/OverlayParamsDonationGoal.vue";
import OverlayParamsHeatDistort from "./overlays/OverlayParamsHeatDistort.vue";
import OverlayParamsHighlight from "./overlays/OverlayParamsHighlight.vue";
import OverlayParamsLabels from "./overlays/OverlayParamsLabels.vue";
import OverlayParamsPolls from "./overlays/OverlayParamsPolls.vue";
import OverlayParamsPredictions from "./overlays/OverlayParamsPredictions.vue";
import OverlayParamsQuiz from "./overlays/OverlayParamsQuiz.vue";
import OverlayParamsRaffle from "./overlays/OverlayParamsRaffle.vue";
import OverlayParamsSpotify from "./overlays/OverlayParamsSpotify.vue";
import OverlayParamsTimer from "./overlays/OverlayParamsTimer.vue";
import OverlayParamsUlule from "./overlays/OverlayParamsUlule.vue";
import OverlayParamsClickableAreas from "./overlays/OverlayParamsClickableAreas.vue";
import Icon from "@/components/Icon.vue";

const { t, tm } = useI18n();
const storeAuth = useStoreAuth();
const storeParams = useStoreParams();

const showDockTutorial = ref<boolean>(false);
const subContent = ref<TwitchatDataTypes.OverlayTypes | null>(null);
const search = ref<string>("");

const overlaySearchKeys: { [key: string]: string } = {
	animatedtext: "overlay.animatedText.search_terms",
	bidwar: "overlay.bidWar.search_terms",
	customtrain: "overlay.customTrain.search_terms",
	donationgoals: "donation_goals.search_terms",
	bingogrid: "overlay.bingo_grid.search_terms",
	polls: "overlay.polls.search_terms",
	chatPoll: "overlay.chatPoll.search_terms",
	predictions: "overlay.predictions.search_terms",
	wheel: "overlay.raffle.search_terms",
	bitswall: "overlay.bitswall.search_terms",
	credits: "overlay.credits.search_terms",
	music: "overlay.music_common.search_terms",
	distort: "overlay.heatDistort.search_terms",
	adbreak: "overlay.adBreak.search_terms",
	chathighlight: "overlay.highlight.search_terms",
	labels: "overlay.labels.search_terms",
	counter: "overlay.counters.search_terms",
	timer: "overlay.timer.search_terms",
	ulule: "overlay.ulule.search_terms",
	quiz: "overlay.quiz.search_terms",
	clickableareas: "overlay.clickableareas.search_terms",
};

const isAffiliate = computed<boolean>(
	() => storeAuth.twitch.user.is_affiliate || storeAuth.twitch.user.is_partner,
);
const obsConnected = computed<boolean>(() => OBSWebsocket.instance.connected.value);
const localConnectionAvailable = computed<boolean>(() => Config.instance.OBS_DOCK_CONTEXT);
const exchangeChannelAvailable = computed<boolean>(
	() => localConnectionAvailable.value || obsConnected.value,
);
const subcontentObs = computed<TwitchatDataTypes.ParamDeepSectionsStringType>(
	() => TwitchatDataTypes.ParamDeepSections.OBS,
);
const contentConnexions = computed<TwitchatDataTypes.ParameterPagesStringType>(
	() => TwitchatDataTypes.ParameterPages.CONNECTIONS,
);

const classes = computed<string[]>(() => {
	const res = ["paramsoverlays", "parameterContent"];
	if (subContent.value !== null) res.push("contentOpened");
	return res;
});

onMounted(() => {
	if (storeParams.currentPageSubContent) {
		subContent.value = storeParams.currentPageSubContent as TwitchatDataTypes.OverlayTypes;
	}
});

function reload(): void {
	subContent.value = null;
}

function onNavigateBack(): boolean {
	if (subContent.value != null) {
		subContent.value = null;
		return true;
	}
	return false;
}

function matchesSearch(id: string): boolean {
	if (!search.value) return true;
	const key = overlaySearchKeys[id];
	if (!key) return true;
	const terms = tm(key) as string[];
	if (!terms || !Array.isArray(terms)) return true;
	return terms.some((term) => Utils.search(term, search.value));
}

function getLabel(id: string): string {
	const key = overlaySearchKeys[id];
	if (!key) return id;
	const terms = tm(key) as string[];
	if (!terms || !Array.isArray(terms) || terms.length === 0) return id;
	const label = (terms[0] as unknown as string).toString();
	return label.charAt(0).toUpperCase() + label.slice(1);
}

defineExpose({ reload, onNavigateBack });
</script>

<style scoped lang="less">
.paramsoverlays {
	min-height: 100%;
	&:not(.contentOpened) {
		max-width: 1200px !important;
	}

	.connectObs {
		display: flex;
		flex-direction: row;
		align-items: flex;
		flex-wrap: wrap;
		margin: auto;
		align-items: center;
		justify-content: center;
		gap: 0.5em;
		.dockTuto {
			flex-grow: 1;
			text-align: center;
			img {
				margin-top: 0.5em;
				max-width: 100%;
			}
			.backBt {
				margin-bottom: 0.5em;
			}
		}
	}

	.unified {
		input {
			margin: 0.5em 0;
			width: 100%;
		}
	}

	.list {
		gap: 0.5em;
		@itemWidth: 200px;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(@itemWidth, 1fr));
		.item {
			padding: 0;
			margin: 0;
			aspect-ratio: 16/9;
			height: auto;
			transition:
				filter 0.25s,
				opacity 0.25s,
				transform 0.25s;
			border: none;
			position: relative;
			background-color: var(--background-color-fadest);
			border-radius: var(--border-radius);
			img {
				position: relative;
				width: 100%;
				height: 100%;
				z-index: 1;
				border-radius: var(--border-radius);
				display: block;
			}
			&:hover {
				filter: brightness(1.5);
			}
			.label {
				position: absolute;
				top: 50%;
				left: 50%;
				width: calc(100% - 2em);
				color: var(--color-text);
				transform: translate(-50%, -50%);
			}
			.platform {
				width: 2em;
				height: 2em;
				padding: 0.25em;
				z-index: 1;
				background-color: white;
				top: 0;
				left: 0;
				position: absolute;
				border-top-left-radius: var(--border-radius);
				border-bottom-right-radius: calc(var(--border-radius) * 2);
				.icon {
					top: 0;
					// left: 0;
					width: 100%;
					height: 100%;
				}

				&.twitch {
					.icon {
						color: #a970ff;
					}
				}

				&.twitchat {
					.icon {
						color: black;
					}
				}
			}
		}
		:deep(.newFlag) {
			img {
				border: 3px solid var(--color-secondary);
				border-radius: var(--border-radius);
			}
			.platform {
				top: 3px;
				left: 2px;
				border-top-left-radius: calc(var(--border-radius) * 0.75);
			}
		}
	}

	.content {
		flex: 1;
		display: flex;
		flex-direction: column;
		min-height: 100%;
		.block {
			width: 100%;
			flex: 1;
			min-height: 100%;
		}
	}

	.overlayItem-enter-from,
	.overlayItem-leave-to {
		opacity: 0;
		transform: scale(0.8);
	}
	.overlayItem-leave-to {
		opacity: 0;
		transform: scale(0.8);
		display: none;
		transition: none;
	}
}

@media only screen and (max-width: 600px) {
	.paramsoverlays {
		.list {
			@itemWidth: 40vw;
			grid-template-columns: repeat(auto-fill, minmax(@itemWidth, 1fr));
		}
	}
}
</style>
