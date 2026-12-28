<template>
	<div class="paramstriggers parameterContent">
		<Icon name="broadcast" class="icon" />

		<div class="head">
			<i18n-t scope="global" tag="p" :keypath="headerLabelKey" v-if="!currentTriggerData">
				<template #COUNT><strong>{{ eventsCount }}</strong></template>
			</i18n-t>
			<i18n-t
				scope="global"
				tag="p"
				class="small"
				keypath="triggers.logs.cmd_info"
				v-if="!currentTriggerData && !noTrigger"
			>
				<template #CMD
					><a class="logsLink" href="#" @click.stop="openLogs()">{{
						storeChat.commands.find((v) => v.id == "triggerlogs")?.cmd
					}}</a></template
				>
			</i18n-t>
		</div>

		<section class="card-item emptyState" v-if="noTrigger && !showForm">
			<p>{{ $t("triggers.empty.subtitle") }}</p>
			<ul class="examples">
				<li v-for="example in emptyExamples" :key="example.eventKey">
					<Icon :name="example.eventIcon" />
					<div class="holder">
						<span class="event">{{ $t(example.eventKey) }}</span>
						<span class="action"
							><Icon :name="example.actionIcon" />{{ $t(example.actionKey) }}</span
						>
					</div>
				</li>
			</ul>
			<TTButton class="createBt" icon="add" primary @click="openForm()">{{
				$t("triggers.add_triggerBt")
			}}</TTButton>
		</section>

		<div class="ctas" v-if="showForm || currentTriggerData">
			<TTButton
				class="cta resyncBt"
				small
				v-if="showOBSResync || showForm"
				icon="obs"
				@click="
					listOBSSources();
					listOBSScenes();
				"
				v-tooltip="$t('triggers.resyncOBSBt_tt')"
				:loading="loadingOBSElements"
				>{{ $t("triggers.resyncOBSBt") }}</TTButton
			>

			<TTButton
				class="cta resyncBt"
				small
				icon="channelPoints"
				v-if="canManageRewards && isAffiliate"
				@click="listRewards()"
				v-tooltip="$t('triggers.resyncRewardsBt_tt')"
				:loading="loadingRewards"
				>{{ $t("triggers.resyncRewardsBt") }}</TTButton
			>

			<TTButton
				class="cta resyncBt"
				small
				icon="bits"
				v-if="canReadBits && isAffiliate"
				@click="listPowerUps()"
				v-tooltip="$t('triggers.resyncPowerUpsBt_tt')"
				:loading="loadingPowerUps"
				>{{ $t("triggers.resyncPowerUpsBt") }}</TTButton
			>

			<TTButton
				class="cta resyncBt"
				small
				icon="extension"
				v-if="canManageExtensions"
				@click="listExtensions()"
				v-tooltip="$t('triggers.resyncExtensionBt_tt')"
				:loading="loadingExtension"
				>{{ $t("triggers.resyncExtensionBt") }}</TTButton
			>

			<TTButton
				class="cta resyncBt"
				small
				icon="mixitup"
				v-if="storeMixitup.connected"
				@click="listMixItUp()"
				v-tooltip="$t('triggers.resyncmixitupBt_tt')"
				:loading="loadingMixItUp"
				>{{ $t("triggers.resyncmixitupBt") }}</TTButton
			>

			<TTButton
				class="cta"
				small
				v-if="canTestTrigger"
				icon="test"
				@click="testTrigger(currentTriggerData!)"
				>{{ $t("triggers.testBt") }}</TTButton
			>

			<TTButton
				class="cta"
				v-if="currentTriggerData"
				alert
				small
				icon="delete"
				@click="deleteTrigger(currentTriggerData!.id)"
				>{{ $t("triggers.deleteBt") }}</TTButton
			>
		</div>

		<template v-if="showList && !showForm && !noTrigger">
			<TTButton
				class="createBt"
				v-if="
					activeTriggerCount < Config.instance.MAX_TRIGGERS ||
					(storeAuth.isPremium &&
						activeTriggerCount < Config.instance.MAX_TRIGGERS_PREMIUM)
				"
				icon="add"
				primary
				v-newflag="{ date: 0, id: 'paramsparams_triggers_3' }"
				@click="openForm()"
				>{{ $t("triggers.add_triggerBt") }}</TTButton
			>

			<div class="card-item premium premiumLimit" v-else-if="!storeAuth.isPremium">
				<span>{{
					$t("triggers.nonpremium_limit", {
						MAX: Config.instance.MAX_TRIGGERS,
						MAX_PREMIUM: Config.instance.MAX_TRIGGERS_PREMIUM,
					})
				}}</span>
				<TTButton icon="premium" premium light @click="openPremium()">{{
					$t("premium.become_premiumBt")
				}}</TTButton>
			</div>
			<div class="card-item premium premiumLimit" v-else>
				<span>{{
					$t("triggers.premium_limit", { MAX: Config.instance.MAX_TRIGGERS_PREMIUM })
				}}</span>
			</div>
		</template>

		<TriggerCreateForm
			v-if="showForm"
			@selectTrigger="onSelectTrigger($event)"
			@updateHeader="headerLabelKey = $event"
			:obsScenes="obsScenes"
			:obsSources="obsSources"
			:obsInputs="obsInputs"
			:rewards="rewards"
			:powerUps="powerUps"
			:folderTarget="createFolderTarget"
		/>

		<TriggerActionList
			v-if="currentTriggerData"
			:triggerData="currentTriggerData"
			:obsScenes="obsScenes"
			:obsSources="obsSources"
			:obsInputs="obsInputs"
			:rewards="rewards"
			:powerUps="powerUps"
			:extensions="extensions"
		/>

		<TriggerList
			v-if="showList && !showForm"
			@select="onSelectTrigger($event)"
			@testTrigger="testTrigger($event)"
			@createTrigger="createTriggerWithinFolder($event)"
			:rewards="rewards"
			:powerUps="powerUps"
		/>
	</div>
</template>

<script setup lang="ts">
import TTButton from "@/components/TTButton.vue";
import { storeAuth as useStoreAuth } from "@/store/auth/storeAuth";
import { storeChat as useStoreChat } from "@/store/chat/storeChat";
import { storeCounters as useStoreCounters } from "@/store/counters/storeCounters";
import { storeDebug as useStoreDebug } from "@/store/debug/storeDebug";
import { storeExtension as useStoreExtension } from "@/store/extension/storeExtension";
import { storeMixitup as useStoreMixitup } from "@/store/mixitup/storeMixitup";
import { storeParams as useStoreParams } from "@/store/params/storeParams";
import { storeRewards as useStoreRewards } from "@/store/rewards/storeRewards";
import { storeMain as useStoreMain } from "@/store/storeMain";
import { storeTriggers as useStoreTriggers } from "@/store/triggers/storeTriggers";
import { storeUsers as useStoreUsers } from "@/store/users/storeUsers";
import { storeValues as useStoreValues } from "@/store/values/storeValues";
import {
	TriggerTypeDefinitionFromType,
	TriggerTypesDefinitionList,
	type TriggerData,
	type TriggerTypeDefinition,
} from "@/types/TriggerActionDataTypes";
import { TriggerTypes, type TriggerTypesValue } from "@/types/TriggerTypes.js";
import { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import type { TwitchDataTypes } from "@/types/twitch/TwitchDataTypes";
import Config from "@/utils/Config";
import type { OBSInputItem, OBSSceneItem, OBSSourceItem } from "@/utils/OBSWebsocket";
import OBSWebsocket from "@/utils/OBSWebsocket";
import SchedulerHelper from "@/utils/SchedulerHelper";
import Utils from "@/utils/Utils";
import { toast } from "@/utils/toast/toast.js";
import TriggerActionHandler from "@/utils/triggers/TriggerActionHandler";
import { TwitchScopes } from "@/utils/twitch/TwitchScopes";
import TwitchUtils from "@/utils/twitch/TwitchUtils";
import { computed, onBeforeMount, onBeforeUnmount, ref, triggerRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import TriggerActionList from "./triggers/TriggerActionList.vue";
import TriggerCreateForm from "./triggers/TriggerCreateForm.vue";
import TriggerList from "./triggers/TriggerList.vue";

const { t } = useI18n();
const storeAuth = useStoreAuth();
const storeChat = useStoreChat();
const storeCounters = useStoreCounters();
const storeDebug = useStoreDebug();
const storeMain = useStoreMain();
const storeMixitup = useStoreMixitup();
const storeParams = useStoreParams();
const storeRewards = useStoreRewards();
const storeTriggers = useStoreTriggers();
const storeUsers = useStoreUsers();
const storeValues = useStoreValues();
const storeExtension = useStoreExtension();

const eventsCount = ref<number>(0);
const showForm = ref<boolean>(false);
const loadingRewards = ref<boolean>(false);
const loadingPowerUps = ref<boolean>(false);
const loadingMixItUp = ref<boolean>(false);
const loadingExtension = ref<boolean>(false);
const loadingOBSElements = ref<boolean>(false);
const headerLabelKey = ref<string>("triggers.header");
const createFolderTarget = ref<string>("");
const obsScenes = ref<OBSSceneItem[]>([]);
const obsSources = ref<OBSSourceItem[]>([]);
const obsInputs = ref<OBSInputItem[]>([]);
const rewards = ref<TwitchDataTypes.Reward[]>([]);
const powerUps = ref<TwitchDataTypes.CustomPowerUp[]>([]);

let renameOBSElementHandler: () => void;

const currentTriggerData = computed<TriggerData | null>(() => {
	return storeTriggers.currentEditTriggerData;
});
const showList = computed<boolean>(() => {
	return currentTriggerData.value == null;
});
const isAffiliate = computed<boolean>(() => {
	return storeAuth.twitch.user.is_affiliate || storeAuth.twitch.user.is_partner;
});
const canManageRewards = computed<boolean>(() => {
	return TwitchUtils.hasScopes([TwitchScopes.MANAGE_REWARDS]);
});
const canReadBits = computed<boolean>(() => {
	return TwitchUtils.canListPowerUps();
});
const canManageExtensions = computed<boolean>(() => {
	return TwitchUtils.hasScopes([TwitchScopes.EXTENSIONS]);
});
const extensions = computed(() => {
	return storeExtension.availableExtensions;
});

const showOBSResync = computed<boolean>(() => {
	if (!currentTriggerData.value) return false;
	if (currentTriggerData.value.type == TriggerTypes.HEAT_CLICK) return true;
	if (currentTriggerData.value.actions.length === 0) return false;
	return currentTriggerData.value.actions.findIndex((v) => v.type == "obs") > -1;
});

const canTestTrigger = computed<boolean>(() => {
	if (!currentTriggerData.value) return false;
	let events: TriggerTypeDefinition[] = TriggerTypesDefinitionList().concat();
	const e = events.find((v) => v.value == currentTriggerData.value?.type);
	return e?.testMessageType != undefined;
});

const activeTriggerCount = computed<number>(() => {
	return storeTriggers.triggerList.filter((v) => v.enabled !== false).length;
});

const noTrigger = computed<boolean>(() => {
	return storeTriggers.triggerList?.length === 0;
});

//Examples displayed when user has no trigger yet
const emptyExamples = [
	{
		eventIcon: "follow",
		actionIcon: "obs",
		eventKey: "triggers.empty.follow_event",
		actionKey: "triggers.empty.follow_action",
	},
	{
		eventIcon: "channelPoints",
		actionIcon: "spotify",
		eventKey: "triggers.empty.reward_event",
		actionKey: "triggers.empty.reward_action",
	},
	{
		eventIcon: "online",
		actionIcon: "discord",
		eventKey: "triggers.empty.live_event",
		actionKey: "triggers.empty.live_action",
	},
	{
		eventIcon: "train",
		actionIcon: "obs",
		eventKey: "triggers.empty.hypetrain_event",
		actionKey: "triggers.empty.hypetrain_action",
	},
	{
		eventIcon: "bits",
		actionIcon: "voicemod",
		eventKey: "triggers.empty.cheer_event",
		actionKey: "triggers.empty.cheer_action",
	},
	{
		eventIcon: "firstTime",
		actionIcon: "obs",
		eventKey: "triggers.empty.first_message_event",
		actionKey: "triggers.empty.first_message_action",
	},
	{
		eventIcon: "channelPoints",
		actionIcon: "goxlr",
		eventKey: "triggers.empty.reward_goxlr_event",
		actionKey: "triggers.empty.reward_goxlr_action",
	},
	{
		eventIcon: "sub",
		actionIcon: "animate",
		eventKey: "triggers.empty.sub_event",
		actionKey: "triggers.empty.sub_action",
	},
	{
		eventIcon: "kofi",
		actionIcon: "whispers",
		eventKey: "triggers.empty.kofi_event",
		actionKey: "triggers.empty.kofi_action",
	},
	{
		eventIcon: "goxlr",
		actionIcon: "prediction",
		eventKey: "triggers.empty.goxlr_button_event",
		actionKey: "triggers.empty.goxlr_button_action",
	},
	{
		eventIcon: "click",
		actionIcon: "obs",
		eventKey: "triggers.empty.heat_event",
		actionKey: "triggers.empty.heat_action",
	},
];

onBeforeMount(() => {
	//List all available trigger types
	let events: TriggerTypeDefinition[] = TriggerTypesDefinitionList().concat();
	eventsCount.value = events.length;
	if (OBSWebsocket.instance.connected) {
		listOBSScenes();
		listOBSSources();
	}
	if (TwitchUtils.hasScopes([TwitchScopes.LIST_REWARDS])) {
		listRewards();
	}
	if (TwitchUtils.canListPowerUps()) {
		listPowerUps();
	}
	if (TwitchUtils.hasScopes([TwitchScopes.EXTENSIONS])) {
		listExtensions();
	}
	if (storeMixitup.connected) {
		listMixItUp();
	}

	renameOBSElementHandler = async () => {
		//For some reason we need to call OBS twice to get latest changes
		await listOBSScenes();
		await listOBSScenes();

		await listOBSSources();
		await listOBSSources();
	};
	OBSWebsocket.instance.addEventListener("ON_OBS_INPUT_NAME_CHANGED", renameOBSElementHandler);
	OBSWebsocket.instance.addEventListener("ON_OBS_SCENE_NAME_CHANGED", renameOBSElementHandler);
	OBSWebsocket.instance.addEventListener("ON_OBS_FILTER_NAME_CHANGED", renameOBSElementHandler);

	let debounceTimeout = -1;
	//Watch for any change on the selected trigger
	watch(
		() => currentTriggerData.value,
		() => {
			clearTimeout(debounceTimeout);
			debounceTimeout = window.setTimeout(() => {
				if (currentTriggerData.value) {
					if (currentTriggerData.value.type == TriggerTypes.SCHEDULE) {
						//Force reschedule after an update
						SchedulerHelper.instance.scheduleTrigger(currentTriggerData.value);
					}
					storeTriggers.saveTriggers();
				}
			}, 1000);
		},
		{ deep: true },
	);

	//Check for OBS connection change event.
	//if connection has been established, load scenes and sources
	watch(
		() => OBSWebsocket.instance.connected.value,
		async () => {
			if (OBSWebsocket.instance.connected.value) {
				await listOBSScenes();
				await listOBSSources();
			}
		},
	);

	watch(
		() => storeAuth.newScopesToRequest,
		() => {
			if (TwitchUtils.hasScopes([TwitchScopes.LIST_REWARDS])) {
				listRewards();
			}
			if (TwitchUtils.canListPowerUps()) {
				listPowerUps();
			}
		},
	);

	if (
		storeMain.tempStoreValue &&
		typeof storeMain.tempStoreValue === "object" &&
		"type" in storeMain.tempStoreValue &&
		storeMain.tempStoreValue.type == "trigger"
	) {
		const data = storeMain.tempStoreValue as {
			type: string;
			id: string;
		};
		const trigger = storeTriggers.triggerList.find((v) => v.id == data.id);
		if (trigger) {
			storeTriggers.currentEditTriggerData = trigger;
		}
		console.log(data, trigger);
		storeMain.tempStoreValue = null;
	}
});

onBeforeUnmount(() => {
	OBSWebsocket.instance.removeEventListener("ON_OBS_INPUT_NAME_CHANGED", renameOBSElementHandler);
	OBSWebsocket.instance.removeEventListener("ON_OBS_SCENE_NAME_CHANGED", renameOBSElementHandler);
	OBSWebsocket.instance.removeEventListener(
		"ON_OBS_FILTER_NAME_CHANGED",
		renameOBSElementHandler,
	);
});

/**
 * Called when back button is clicked on params header
 */
function onNavigateBack(): boolean {
	createFolderTarget.value = "";
	return reload();
}

/**
 * Called when back button is clicked on params header
 */
function reload(): boolean {
	if (!showList.value || showForm.value) {
		showForm.value = false;
		createFolderTarget.value = "";
		storeTriggers.openTriggerList();
		headerLabelKey.value = "triggers.header";
		return true;
	}
	return false;
}

/**
 * Opens the premium page
 */
function openPremium(): void {
	storeParams.openParamsPage(TwitchatDataTypes.ParameterPages.PREMIUM);
}

/**
 * Opens the form
 */
function openForm(): void {
	headerLabelKey.value = "triggers.header_select_trigger";
	showForm.value = true;
}

/**
 * Called when an existing trigger is selected for edition
 * @param triggerData
 */
function onSelectTrigger(triggerData: TriggerData): void {
	storeTriggers.openTriggerEdition(triggerData);
	showForm.value = false;
	createFolderTarget.value = "";
}

/**
 * Opens trigger logs
 */
function openLogs(): void {
	storeParams.openModal("triggersLogs");
}

/**
 * Lists OBS sources, scenes and filters
 */
async function listOBSSources(): Promise<void> {
	loadingOBSElements.value = true;
	await Utils.promisedTimeout(250);
	let sources: OBSSourceItem[] = [];
	let inputs: OBSInputItem[] = [];
	try {
		sources = await OBSWebsocket.instance.getSources();
		inputs = await OBSWebsocket.instance.getInputs();
	} catch (error) {
		obsSources.value = [];
		toast(t("error.obs_sources_loading"), { type: "error" });
		loadingOBSElements.value = false;
		return;
	}

	sources.sort((a, b) => {
		if (a.sourceName.toLowerCase() < b.sourceName.toLowerCase()) return -1;
		if (a.sourceName.toLowerCase() > b.sourceName.toLowerCase()) return 1;
		return 0;
	});

	inputs.sort((a, b) => {
		if (a.inputName.toLowerCase() < b.inputName.toLowerCase()) return -1;
		if (a.inputName.toLowerCase() > b.inputName.toLowerCase()) return 1;
		return 0;
	});

	obsSources.value = sources;
	obsInputs.value = inputs;
	loadingOBSElements.value = false;
}

/**
 * Lists OBS Scenes
 */
async function listOBSScenes(): Promise<void> {
	let scenes: OBSSceneItem[] = [];
	try {
		scenes = await OBSWebsocket.instance.getScenes();
	} catch (error) {
		obsScenes.value = [];
		toast(t("error.obs_scenes_loading"), { type: "error" });
		return;
	}

	scenes.sort((a, b) => {
		if (a.sceneName.toLowerCase() < b.sceneName.toLowerCase()) return -1;
		if (a.sceneName.toLowerCase() > b.sceneName.toLowerCase()) return 1;
		return 0;
	});
	obsScenes.value = scenes;
}

/**
 * Lists the rewards
 */
async function listRewards(): Promise<void> {
	loadingRewards.value = true;
	rewards.value = await storeRewards.loadRewards();
	await Utils.promisedTimeout(200); //Just make sure the loading is visible in case query runs crazy fast
	loadingRewards.value = false;
}

/**
 * Lists the power ups
 */
async function listPowerUps(): Promise<void> {
	loadingPowerUps.value = true;
	powerUps.value = await storeRewards.loadPowerUps();
	await Utils.promisedTimeout(200); //Just make sure the loading is visible in case query runs crazy fast
	loadingPowerUps.value = false;
}

/**
 * Lists twitch extensions
 */
async function listExtensions(): Promise<void> {
	loadingExtension.value = true;
	await storeExtension.updateInternalStates();
	await Utils.promisedTimeout(200); //Just make sure the loading is visible in case query runs crazy fast
	loadingExtension.value = false;
}

/**
 * Lists Mix It Up commands
 */
async function listMixItUp(): Promise<void> {
	loadingMixItUp.value = true;
	storeMixitup.listCommands();
	await Utils.promisedTimeout(200); //Just make sure the loading is visible in case query runs crazy fast
	loadingMixItUp.value = false;
}

/**
 * Simulates a trigger's execution
 */
function createTriggerWithinFolder(folderId: string): void {
	createFolderTarget.value = folderId;
	openForm();
}

/**
 * Simulates a trigger's execution
 */
function testTrigger(trigger: TriggerData): void {
	const triggerEvent = TriggerTypeDefinitionFromType(trigger.type);

	if (triggerEvent?.testMessageType) {
		//Special case for schedules
		if (trigger.type === TriggerTypes.SCHEDULE) {
			TriggerActionHandler.instance.parseScheduleTrigger(trigger, true);
		} else //If it's s slash command
		// if(trigger.type === TriggerTypes.SLASH_COMMAND) {
		// storeDebug.simulateMessage<TwitchatDataTypes.ChatMessageTypes>(triggerEvent.testMessageType, (data)=> {
		// 	let m = data
		// 	void TriggerActionHandler.instance.execute(m, true, trigger.id);
		// }, false);
		// }else

		//If it's a notice type
		if (triggerEvent.testMessageType == TwitchatDataTypes.TwitchatMessageType.NOTICE) {
			storeDebug.simulateNotice<TwitchatDataTypes.MessageNoticeData>(
				triggerEvent.testNoticeType,
				(data) => {
					const m = data as TwitchatDataTypes.MessageNoticeData;
					switch (m.noticeId) {
						case TwitchatDataTypes.TwitchatNoticeType.EMERGENCY_MODE: {
							(m as TwitchatDataTypes.MessageEmergencyModeInfo).enabled =
								triggerEvent.value == TriggerTypes.EMERGENCY_MODE_START;
							break;
						}
						case TwitchatDataTypes.TwitchatNoticeType.SHIELD_MODE: {
							(m as TwitchatDataTypes.MessageShieldMode).enabled =
								triggerEvent.value == TriggerTypes.SHIELD_MODE_ON;
							break;
						}
					}
					TriggerActionHandler.instance.execute(data, true);
				},
				false,
			);

			//If it's any other message type
		} else {
			storeDebug.simulateMessage<TwitchatDataTypes.ChatMessageTypes>(
				triggerEvent.testMessageType,
				async (data) => {
					let m = data;
					let amount = Math.round(Math.random() * 100 + 1);
					let amountFormatted = "$" + amount;

					//Slash commands simulation
					if (trigger.type == TriggerTypes.SLASH_COMMAND) {
						const typedMessage = m as TwitchatDataTypes.MessageChatData;
						void TriggerActionHandler.instance.executeTrigger(
							trigger,
							typedMessage,
							true,
							trigger.chatCommand,
						);
						return;
					} else //Chat message simulation
					if (m.type == TwitchatDataTypes.TwitchatMessageType.MESSAGE) {
						switch (triggerEvent.value) {
							case TriggerTypes.CHAT_COMMAND: {
								//Add the command to the fake text message
								m.message = trigger.chatCommand + " " + m.message;
								m.message_html = trigger.chatCommand + " " + m.message_html;
								break;
							}
							case TriggerTypes.FIRST_ALL_TIME: {
								m.twitch_isFirstMessage = true;
								break;
							}
							case TriggerTypes.FIRST_TODAY: {
								m.todayFirst = true;
								break;
							}
							case TriggerTypes.RETURNING_USER: {
								m.twitch_isReturning = true;
								break;
							}
						}
					} else //Reward redeem simulation
					if (m.type == TwitchatDataTypes.TwitchatMessageType.REWARD) {
						//Inject actual reward data
						let twitchReward = storeRewards.rewardList.find(
							(v) => v.id == trigger.rewardId,
						);
						if (twitchReward) {
							m.reward = {
								id: twitchReward.id,
								cost: twitchReward.cost,
								description: twitchReward.prompt,
								title: twitchReward.title,
								color: twitchReward.background_color,
								icon: {
									sd: twitchReward.image?.url_1x ?? "",
									hd: twitchReward.image?.url_4x,
								},
							};
						}
					} else //Power Up redeem simulation
					if (m.type == TwitchatDataTypes.TwitchatMessageType.CUSTOM_POWER_UP) {
						let powerUp = storeRewards.powerUpList.find(
							(v) => v.id == trigger.powerUpId,
						);
						if (powerUp) {
							m.powerUpId = powerUp.id;
							m.cost = powerUp.bits;
							m.powerUpTitle = powerUp.title;
						}
					} else //OBS scene change simulation
					if (m.type == TwitchatDataTypes.TwitchatMessageType.OBS_SCENE_CHANGE) {
						m.sceneName = trigger.obsScene!;
					} else //OBS source toggle simulation
					if (m.type == TwitchatDataTypes.TwitchatMessageType.OBS_SOURCE_TOGGLE) {
						m.sourceName = trigger.obsSource!;
						m.visible = trigger.type == TriggerTypes.OBS_SOURCE_ON;
					} else //OBS source toggle simulation
					if (m.type == TwitchatDataTypes.TwitchatMessageType.OBS_PLAYBACK_STATE_UPDATE) {
						m.inputName = trigger.obsInput!;
						const typeToState: Partial<{
							[
								key in TriggerTypesValue
							]: TwitchatDataTypes.MessageOBSPlaybackStateValue;
						}> = {};
						typeToState[TriggerTypes.OBS_PLAYBACK_ENDED] = "complete";
						typeToState[TriggerTypes.OBS_PLAYBACK_STARTED] = "start";
						typeToState[TriggerTypes.OBS_PLAYBACK_PAUSED] = "pause";
						typeToState[TriggerTypes.OBS_PLAYBACK_NEXT] = "next";
						typeToState[TriggerTypes.OBS_PLAYBACK_PREVIOUS] = "prev";
						typeToState[TriggerTypes.OBS_PLAYBACK_RESTARTED] = "restart";
						if (typeToState[trigger.type]) {
							m.state = typeToState[trigger.type]!;
						} else {
							toast(
								`Trigger type "${trigger.type}" is missing associated state on ParamsTriggers.vue`,
								{ type: "error" },
							);
						}
					} else //Counter update simulation
					if (m.type == TwitchatDataTypes.TwitchatMessageType.COUNTER_UPDATE) {
						const counter = storeCounters.counterList.find(
							(v) => v.id == trigger.counterId,
						);
						if (counter) {
							m.counter = counter;
							switch (trigger.type) {
								case TriggerTypes.COUNTER_EDIT:
								case TriggerTypes.COUNTER_ADD:
									m.added = m.added_abs = 10;
									break;
								case TriggerTypes.COUNTER_DEL:
									m.added = -10;
									m.added_abs = 10;
									break;
								case TriggerTypes.COUNTER_LOOPED:
									m.looped = true;
									break;
								case TriggerTypes.COUNTER_MAXED:
									m.maxed = true;
									break;
								case TriggerTypes.COUNTER_MINED:
									m.mined = true;
									break;
							}
						}
					}

					//Value update simulation
					if (m.type == TwitchatDataTypes.TwitchatMessageType.VALUE_UPDATE) {
						const value = storeValues.valueList.find((v) => v.id == trigger.valueId);
						if (value) {
							m.value = value;
							m.oldValue = value.value;
						}
					}

					//Timer start simulation
					if (triggerEvent.value == TriggerTypes.TIMER_START) {
						//Set the timer as not stopped
						(m as TwitchatDataTypes.MessageTimerData).stopped = false;
					} /**
					 * Countdown start simulation
					 */ else if (triggerEvent.value == TriggerTypes.COUNTDOWN_START) {
						//Remove end date so it counts as a countdown start not an end
						const cd = m as TwitchatDataTypes.MessageCountdownData;
						cd.complete = false;
						delete cd.endedAt_ms;
						delete cd.endedAt_str;
						delete cd.finalDuration_ms;
						delete cd.finalDuration_str;
					} else //Subgift simulation
					if (triggerEvent.value == TriggerTypes.SUBGIFT) {
						const sub = m as TwitchatDataTypes.MessageSubscriptionData;
						sub.is_gift = true;
						const recipients = [];
						do {
							recipients.push(Utils.pickRand(storeUsers.users)!);
						} while (Math.random() > 0.25);
						sub.gift_recipients = recipients;
						sub.gift_count = recipients.length;
					} else if (triggerEvent.value == TriggerTypes.TIMEOUT) {
						//set timeout duration
						(m as TwitchatDataTypes.MessageBanData).duration_s = Math.round(
							Math.random() * 666,
						);
					} else if (triggerEvent.value == TriggerTypes.BAN) {
						//Remove ban duration so it counts as a ban, not a timeout
						delete (m as TwitchatDataTypes.MessageBanData).duration_s;
					} else if (
						triggerEvent.value == TriggerTypes.SHOUTOUT_IN ||
						triggerEvent.value == TriggerTypes.SHOUTOUT_OUT
					) {
						//Force proper "received" state
						(m as TwitchatDataTypes.MessageShoutoutData).received =
							triggerEvent.value == TriggerTypes.SHOUTOUT_IN;
					} else if (
						triggerEvent.value == TriggerTypes.SHARED_CHAT_JOIN ||
						triggerEvent.value == TriggerTypes.SHARED_CHAT_LEAVE ||
						triggerEvent.value == TriggerTypes.SHARED_CHAT_END
					) {
						//Force proper shared chat session step
						const session = m as TwitchatDataTypes.MessageSharedChatSessionData;
						if (triggerEvent.value == TriggerTypes.SHARED_CHAT_JOIN) {
							session.event = "join";
							//Consider the last participants as the ones that just joined
							session.newParticipants = session.participants.slice(-2);
						} else if (triggerEvent.value == TriggerTypes.SHARED_CHAT_LEAVE) {
							session.event = "leave";
							//Consider the last participants as the ones that just left
							session.leftParticipants = session.participants.splice(-2);
						} else {
							session.event = "end";
							session.participants = [];
						}
					} else if (triggerEvent.value == TriggerTypes.HEAT_CLICK) {
						//Force proper heat click target
						if (trigger.heatClickSource == "area" && trigger.heatAreaIds) {
							(m as TwitchatDataTypes.MessageHeatClickData).areaId = Utils.pickRand(
								trigger.heatAreaIds,
							)!;
						}
						if (trigger.heatClickSource == "obs" && trigger.heatObsSource) {
							(m as TwitchatDataTypes.MessageHeatClickData).obsSource =
								trigger.obsSource;
						}
					} else if (
						triggerEvent.value == TriggerTypes.GOXLR_BUTTON_PRESSED ||
						triggerEvent.value == TriggerTypes.GOXLR_BUTTON_RELEASED
					) {
						//Force a button
						(m as TwitchatDataTypes.MessageGoXLRButtonData).button = Utils.pickRand(
							trigger.goxlrButtons!,
						)!;
						(m as TwitchatDataTypes.MessageGoXLRButtonData).pressed =
							triggerEvent.value == TriggerTypes.GOXLR_BUTTON_PRESSED;
					} else if (
						triggerEvent.value == TriggerTypes.GOXLR_FX_ENABLED ||
						triggerEvent.value == TriggerTypes.GOXLR_FX_DISABLED
					) {
						(m as TwitchatDataTypes.MessageGoXLRFXEnableChangeData).enabled =
							triggerEvent.value == TriggerTypes.GOXLR_FX_ENABLED;
						(m as TwitchatDataTypes.MessageGoXLRFXEnableChangeData).fxIndex =
							Utils.pickRand([0, 1, 2, 3, 4, 5])!;
					} else if (triggerEvent.value == TriggerTypes.COMMUNITY_CHALLENGE_COMPLETE) {
						//Remove ban duration so it counts as a ban, not a timeout
						(
							m as TwitchatDataTypes.MessageCommunityChallengeContributionData
						).challenge.progress = (
							m as TwitchatDataTypes.MessageCommunityChallengeContributionData
						).challenge.goal;
					} else if (triggerEvent.value == TriggerTypes.TRACK_ADD_TO_QUEUE_FAILED) {
						const code = Utils.pickRand<
							TwitchatDataTypes.MessageMusicAddedToQueueData["failCode"]
						>([
							"spotify_not_connected",
							"wrong_url",
							"no_result",
							"api_queue",
							"api_playlist",
							"max_duration",
							"no_active_device",
							"spotify_max_per_user_reached",
						])!;
						(m as TwitchatDataTypes.MessageMusicAddedToQueueData).failCode = code;
						(m as TwitchatDataTypes.MessageMusicAddedToQueueData).failReason = t(
							"triggers.actions.music.fail_reasons." + code,
							{
								DURATION: "03:33",
								SEARCH: "Mitchiri Neko March",
							},
						);
					} else if (triggerEvent.value == TriggerTypes.AD_APPROACHING) {
						(m as TwitchatDataTypes.MessageAdBreakApproachingData).delay_ms =
							trigger.adBreakDelay || 0;
					} else if (triggerEvent.value == TriggerTypes.STREAMLABS_DONATION) {
						(m as TwitchatDataTypes.StreamlabsDonationData).eventType = "donation";
						(m as TwitchatDataTypes.StreamlabsDonationData).amount = amount;
						(m as TwitchatDataTypes.StreamlabsDonationData).amountFormatted =
							amountFormatted;
					} else if (triggerEvent.value == TriggerTypes.STREAMLABS_MERCH) {
						(m as TwitchatDataTypes.StreamlabsMerchData).eventType = "merch";
						(m as TwitchatDataTypes.StreamlabsMerchData).product = "T-shirt";
					} else if (triggerEvent.value == TriggerTypes.STREAMLABS_PATREON_PLEDGE) {
						(m as TwitchatDataTypes.StreamlabsPatreonPledgeData).eventType =
							"patreon_pledge";
						(m as TwitchatDataTypes.StreamlabsPatreonPledgeData).amount = amount;
						(m as TwitchatDataTypes.StreamlabsPatreonPledgeData).amountFormatted =
							amountFormatted;
					} else if (triggerEvent.value == TriggerTypes.PATREON_NEW_MEMBER) {
						(m as TwitchatDataTypes.PatreonNewMemberData).eventType = "new_member";
					} else if (triggerEvent.value == TriggerTypes.PATREON_RESUB) {
						(m as TwitchatDataTypes.PatreonResubData).eventType = "resub";
					} else if (triggerEvent.value == TriggerTypes.PATREON_TIER_CHANGE) {
						(m as TwitchatDataTypes.PatreonTierChangeData).eventType = "tier_change";
						(m as TwitchatDataTypes.PatreonTierChangeData).previousTier = {
							amount: 3,
							title: "My previous pledge",
						};
					} else if (triggerEvent.value == TriggerTypes.STREAMLABS_CHARITY_TIP) {
						(m as TwitchatDataTypes.StreamlabsCharityData).eventType = "charity";
						(m as TwitchatDataTypes.StreamlabsCharityData).amount = amount;
						(m as TwitchatDataTypes.StreamlabsCharityData).amountFormatted =
							amountFormatted;
					} else if (triggerEvent.value == TriggerTypes.KOFI_DONATION) {
						(m as TwitchatDataTypes.KofiDonationData).eventType = "donation";
						(m as TwitchatDataTypes.KofiDonationData).amount = amount;
						(m as TwitchatDataTypes.KofiDonationData).amountFormatted = amountFormatted;
					} else if (triggerEvent.value == TriggerTypes.KOFI_MERCH) {
						(m as TwitchatDataTypes.KofiMerchData).eventType = "merch";
						(m as TwitchatDataTypes.KofiMerchData).products = [
							{ id: "123456", name: "T-shirt", quantity: 1 },
							{ id: "234561", name: "Hoodie", quantity: 1 },
						];
					} else if (triggerEvent.value == TriggerTypes.KOFI_SUBSCRIPTION) {
						(m as TwitchatDataTypes.KofiSubscriptionData).eventType = "subscription";
						(m as TwitchatDataTypes.KofiSubscriptionData).amount = amount;
						(m as TwitchatDataTypes.KofiSubscriptionData).amountFormatted =
							amountFormatted;
						(m as TwitchatDataTypes.KofiSubscriptionData).tier = Utils.pickRand([
							"Gold",
							"Bronze",
							"Silver",
							"Poop",
						])!;
					} else if (triggerEvent.value == TriggerTypes.KOFI_COMMISSION) {
						(m as TwitchatDataTypes.KofiCommissionData).eventType = "commission";
						(m as TwitchatDataTypes.KofiCommissionData).amount = amount;
						(m as TwitchatDataTypes.KofiCommissionData).amountFormatted =
							amountFormatted;
						(m as TwitchatDataTypes.KofiCommissionData).currency = "EUR";
					} else if (triggerEvent.value == TriggerTypes.STREAMLOOTS_GIFT) {
						(m as TwitchatDataTypes.StreamlootsPackGiftData).eventType = "gift";
						(m as TwitchatDataTypes.StreamlootsPackGiftData).giftee =
							Utils.pickRand(storeUsers.users)?.displayNameOriginal || "Twitchat";
					} else if (triggerEvent.value == TriggerTypes.STREAMLOOTS_COMMUNITY_GIFT) {
						(m as TwitchatDataTypes.StreamlootsCommunityGiftData).eventType =
							"community_gift";
						(m as TwitchatDataTypes.StreamlootsCommunityGiftData).collectionName =
							"My super pack";
					} else if (triggerEvent.value == TriggerTypes.STREAMLOOTS_LEGENDARY) {
						(m as TwitchatDataTypes.StreamlootsLegendaryObtainedData).eventType =
							"legendary";
					} else if (triggerEvent.value == TriggerTypes.TIPEEE_SUB) {
						(m as TwitchatDataTypes.MessageTipeeeDonationData).recurring = true;
					} else if (triggerEvent.value == TriggerTypes.TIPEEE_RESUB) {
						(m as TwitchatDataTypes.MessageTipeeeDonationData).recurring = true;
						(m as TwitchatDataTypes.MessageTipeeeDonationData).recurringCount =
							Math.round(Math.random() * 10);
					} else if (triggerEvent.value == TriggerTypes.POWER_UP_MESSAGE) {
						(m as TwitchatDataTypes.MessageChatData).twitch_animationId =
							Utils.pickRand(["rainbow-eclipse", "simmer"])!;
					} else if (triggerEvent.value == TriggerTypes.TWITCH_GIF) {
						const gifMessage = m as TwitchatDataTypes.MessageChatData;
						gifMessage.twitch_gif = {
							url: "https://media4.giphy.com/media/v1.Y2lkPTc5MGI3NjExcTZjZjQ1ZGF0bDlicXRoeW43Y2tzZnoxem9jamNtYXM0OGhpcmdmbCZlcD12MV9pbnRlcm5hbF9naWZfYnlfaWQmY3Q9Zw/90FH7I3McAQ7u/giphy.gif",
							description: "Angry spongebob",
						};
						// Real GIF messages carry no text, only the GIF
						gifMessage.message = "";
						gifMessage.message_chunks = [];
						gifMessage.message_html = "";
						gifMessage.message_size = 0;
					} else if (triggerEvent.value == TriggerTypes.VOICEMOD) {
						delete (m as TwitchatDataTypes.MessageVoicemodData).soundID;
						delete (m as TwitchatDataTypes.MessageVoicemodData).soundName;
					} else if (triggerEvent.value == TriggerTypes.VOICEMOD_SOUND_EFFECT) {
						delete (m as TwitchatDataTypes.MessageVoicemodData).voiceID;
						delete (m as TwitchatDataTypes.MessageVoicemodData).voiceName;
					} else if (
						triggerEvent.value == TriggerTypes.VOICEMOD_VOICE_CHANGER_ON ||
						triggerEvent.value == TriggerTypes.VOICEMOD_VOICE_CHANGER_OFF
					) {
						(m as TwitchatDataTypes.MessageVoicemodVoiceChangerStateData).enabled =
							triggerEvent.value == TriggerTypes.VOICEMOD_VOICE_CHANGER_ON;
					} else if (triggerEvent.value == TriggerTypes.MONITOR_RESTRICT_OFF) {
						(m as TwitchatDataTypes.MessageLowtrustTreatmentData).restricted = (
							m as TwitchatDataTypes.MessageLowtrustTreatmentData
						).monitored = false;
					} else if (triggerEvent.value == TriggerTypes.MONITOR_ON) {
						(m as TwitchatDataTypes.MessageLowtrustTreatmentData).monitored = true;
					} else if (triggerEvent.value == TriggerTypes.RESTRICT_ON) {
						(m as TwitchatDataTypes.MessageLowtrustTreatmentData).restricted = false;
					} else if (triggerEvent.value == TriggerTypes.MESSAGE_ANSWER) {
						const fakeMessage =
							await storeDebug.simulateMessage<TwitchatDataTypes.MessageChatData>(
								TwitchatDataTypes.TwitchatMessageType.MESSAGE,
								undefined,
								false,
							);
						(m as TwitchatDataTypes.MessageChatData).answersTo = fakeMessage;
					} else if (triggerEvent.value == TriggerTypes.POLL_START) {
						(m as TwitchatDataTypes.MessagePollData).isStart = true;
					} else if (triggerEvent.value == TriggerTypes.PREDICTION_START) {
						(m as TwitchatDataTypes.MessagePredictionData).isStart = true;
					} else if (triggerEvent.value == TriggerTypes.CHAT_POLL_START) {
						(m as TwitchatDataTypes.MessageChatPollData).isStart = true;
					}

					TriggerActionHandler.instance.execute(m, true, trigger.id);
				},
				false,
			);
		}
	}
}

/**
 * Delete a trigger
 * @param id
 */
function deleteTrigger(id: string): void {
	storeMain
		.confirm(t("triggers.delete_confirm"))
		.then(() => {
			showForm.value = false;
			createFolderTarget.value = "";
			storeTriggers.deleteTrigger(id);
			storeTriggers.openTriggerList();
		})
		.catch((error) => {});
}

defineExpose({
	onNavigateBack,
	reload,
});
</script>

<style scoped lang="less">
.paramstriggers {
	.logsLink {
		font-weight: bold;
	}
	.createBt {
		margin: auto;
	}

	.emptyState {
		align-items: center;
		text-align: center;
		gap: 1em;
		.examples {
			display: flex;
			flex-wrap: wrap;
			gap: 0.5em;
			width: 100%;
			list-style: none;
			flex-direction: column;
			font-size: 0.9em;
			li {
				display: flex;
				flex-direction: row;
				gap: 1.2em;
				text-align: left;
				padding: 0.5em 0.75em;
				border-radius: var(--border-radius);
				background-color: var(--background-color-fadest);
				background-image: linear-gradient(
					90deg,
					var(--color-text-fader) 3.2em,
					transparent 3.2em
				);
				& > .icon {
					height: 1.75em;
					width: 1.75em;
					max-width: unset;
					opacity: 0.85;
					color: var(--color-text-inverse);
				}
			}
			.event,
			.action {
				display: flex;
				align-items: flex-start;
				gap: 0.5em;
			}
			.event {
				color: var(--color-secondary);
				font-weight: 600;
			}
			.action {
				font-size: 0.9em;
				opacity: 0.75;
				padding-left: 0.5em;
				&::before {
					content: "↳";
				}
			}
			.icon {
				height: 1em;
				max-width: 1em;
				flex-shrink: 0;
				margin-top: 0.1em;
			}
		}
	}

	.premiumLimit {
		text-align: center;
		.button {
			display: flex;
			margin: auto;
			margin-top: 0.5em;
		}
	}

	.ctas {
		column-gap: 1em;
		row-gap: 0.25em;
		display: flex;
		flex-direction: row;
		align-items: center;
		justify-content: center;
		margin-top: 0.5em;
		flex-wrap: wrap;
	}

	.exportForm {
		margin: auto;
	}
}
</style>
