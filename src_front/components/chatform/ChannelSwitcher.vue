<template>
	<div class="channelswitcher">
		<button
			type="button"
			class="current"
			v-if="currentChannel"
			v-tooltip="{ content: openerLabel }"
			:aria-label="openerLabel"
			aria-haspopup="true"
			:aria-expanded="expand"
			@click.capture="open($event)"
			@click.right="cycleChannel($event)"
		>
			<img
				class="avatar"
				v-if="currentChannel.user.avatarPath"
				:src="currentChannel.user.avatarPath.replace(/300x300/gi, '50x50')"
				:style="{ color: currentChannel.color }"
				alt="avatar"
				referrerpolicy="no-referrer"
			/>
			<div class="avatar" :style="{ color: currentChannel.color }" v-else></div>
			<Icon :name="currentChannel.platform" class="platformIcon" />
		</button>

		<div class="popin blured-background-window" ref="popin" v-if="expand">
			<template v-if="showForm && !user">
				<p class="head"><Icon name="online" />{{ t("chat.form.connect_extra_chan") }}</p>
				<SearchUserForm
					v-model="user"
					:staticUserList="liveFollingList"
					:excludedUserIds="channels.map((v) => v.user.id)"
					@close="showForm = false"
					@select="onSelectUser"
					inline
				/>
				<!-- <input type="text" v-model="youtubeUrl" @keyup.enter="connectYoutube"> -->
				<p class="infos"><Icon name="info" />{{ t("chat.form.extra_chan_info") }}</p>
			</template>

			<template v-else>
				<div
					class="channelEntry"
					v-for="entry in channels"
					:class="{ disconnected: !entry.connected }"
				>
					<TTButton
						v-if="entry.isRemoteChan"
						class="actionBt"
						transparent
						medium
						:icon="'pin'"
						:class="{ off: !isPinned(entry) }"
						@click.capture.stop="togglePinState(entry)"
					/>
					<button
						@click="onSelectChannel(entry.user.id, entry.user.login, entry.platform)"
						class="channelInfo"
						:class="{ active: currentChannelId == entry.user.id, live: isLive(entry) }"
						:disabled="!entry.connected"
					>
						<img
							class="avatar"
							v-if="entry.user.avatarPath"
							:src="entry.user.avatarPath.replace(/300x300/gi, '50x50')"
							:style="{ color: entry.color }"
							alt="avatar"
							referrerpolicy="no-referrer"
						/>
						<div class="avatar" :style="{ color: entry.color }" v-else></div>

						<Icon :name="entry.platform" class="platformIcon" />

						<span class="pseudo">{{ entry.user.displayName }}</span>
					</button>

					<TTButton
						v-if="entry.isRemoteChan && entry.connected"
						class="actionBt"
						icon="online"
						transparent
						medium
						v-tooltip="t('global.disconnect')"
						@click.capture.stop="disconnect(entry.user)"
					/>
					<TTButton
						v-else-if="entry.isRemoteChan"
						class="actionBt"
						icon="offline"
						transparent
						medium
						:disabled="!EventSub.instance.canConnectToChannel(entry.user)"
						v-tooltip="t('global.connect')"
						@click.capture.stop="connect(entry.user)"
					/>
				</div>
				<TTButton
					class="addChanBt"
					icon="add"
					v-if="canConnectChans"
					@click="showForm = true"
					transparent
					medium
				/>
			</template>
		</div>
	</div>
</template>

<script setup lang="ts">
import TTButton from "@/components/TTButton.vue";
import type { TwitchDataTypes } from "@/types/twitch/TwitchDataTypes";
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import { gsap } from "gsap/gsap-core";
import {
	computed,
	nextTick,
	onBeforeMount,
	onBeforeUnmount,
	reactive,
	ref,
	useTemplateRef,
	watch,
} from "vue";
import EventSub from "@/utils/twitch/EventSub";
import TwitchUtils from "@/utils/twitch/TwitchUtils";
import YoutubeHelper from "@/utils/youtube/YoutubeHelper";
import SearchUserForm from "../SearchUserForm.vue";
import { useI18n } from "vue-i18n";
import { storeAuth as useStoreAuth } from "@/store/auth/storeAuth";
import { storeStream as useStoreStream } from "@/store/stream/storeStream";
import { storeUsers as useStoreUsers } from "@/store/users/storeUsers";
import { useCloseOnEscape } from "@/composables/useCloseOnEscape.js";

interface ChannelEntry {
	platform: TwitchatDataTypes.ChatPlatform;
	user: TwitchatDataTypes.TwitchatUser;
	color: string;
	isRemoteChan: boolean;
	/**
	 * false for a pinned channel that isn't currently connected
	 */
	connected: boolean;
}

const props = withDefaults(
	defineProps<{
		modelValue?: string;
		platform?: string;
		name?: string;
	}>(),
	{
		modelValue: "",
		platform: "twitch",
		name: "",
	},
);

const emit = defineEmits<{
	"update:modelValue": [value: string];
	"update:platform": [value: string];
	"update:name": [value: string];
	change: [value: string];
}>();

const MAX_PINNED_CHANS = 100;
const { t } = useI18n();
const storeAuth = useStoreAuth();
const storeStream = useStoreStream();
const storeUsers = useStoreUsers();

const expand = ref<boolean>(false);
const showForm = ref<boolean>(false);
const youtubeUrl = ref<string>("");
const currentChannelId = ref<string>("");
const user = ref<TwitchDataTypes.UserInfo | undefined>(undefined);
const liveFollingList = ref<TwitchDataTypes.UserInfo[]>([]);
const liveStates = ref<{ [uid: string]: boolean }>({});

const popin = useTemplateRef<HTMLDivElement>("popin");
useCloseOnEscape(() => close(), undefined, expand);

let clickHandler!: (e: MouseEvent) => void;
const pinnedUsers = ref<{ [key: string]: TwitchatDataTypes.TwitchatUser }>({});

/**
 * Is there room left on EventSub's socket for at least a channel we're not a mod of.
 * Picked channel is checked by connectToExtraChan()
 */
const canConnectChans = computed<boolean>(() => {
	if (channels.value.length >= MAX_PINNED_CHANS) return false;
	return EventSub.instance.canConnectToChannel();
});

const channels = computed<ChannelEntry[]>(() => {
	let chans: ChannelEntry[] = [];

	chans.push({
		platform: "twitch",
		user: storeAuth.twitch.user,
		isRemoteChan: false,
		connected: true,
		color: "transparent",
	});
	if (storeAuth.youtube?.user) {
		chans.push({
			platform: "youtube",
			user: storeAuth.youtube.user,
			isRemoteChan: false,
			connected: true,
			color: "transparent",
		});
	}

	storeStream.connectedTwitchChans.forEach((entry) => {
		chans.push({
			platform: "twitch",
			user: entry.user,
			isRemoteChan: true,
			connected: true,
			color: entry.color,
		});
	});

	//Keep listing pinned channels that aren't connected (disabled state)
	storeStream.autoconnectChans.forEach((chan) => {
		if (chans.find((v) => v.user.id == chan.id && v.platform == chan.platform)) return;
		const user = pinnedUsers.value[chan.platform + ":" + chan.id];
		if (!user) return;
		chans.push({
			platform: chan.platform,
			user,
			isRemoteChan: true,
			connected: false,
			color: "transparent",
		});
	});

	return chans;
});

/**
 * Label of the button that opens the channel list: used as tooltip and accessible name
 */
const openerLabel = computed<string>(() => {
	if (!currentChannel.value) return "";
	return channels.value.length == 1
		? t("chat.form.connect_extra_chan")
		: t("chat.form.extra_chan_tt", {
				USER: currentChannel.value.user.displayNameOriginal,
			});
});

/**
 * Only the channels we can actually write to
 */
const connectedChannels = computed<ChannelEntry[]>(() => {
	return channels.value.filter((v) => v.connected);
});

/**
 * Currently selected channel
 */
const currentChannel = computed<ChannelEntry | undefined>(() => {
	return channels.value.find((v) => v.user.id == currentChannelId.value);
});

/**
 * Loads currently live following for fast channel access
 */
async function loadLiveFollowing(): Promise<void> {
	liveFollingList.value = [];
	const list = await TwitchUtils.getActiveFollowedStreams();
	liveFollingList.value = await TwitchUtils.getUserInfo(list.map((v) => v.user_id));
}

/**
 * Loads live states of remote twitch channels (connected and pinned)
 */
async function loadLiveStates(): Promise<void> {
	const ids = new Set([
		...storeStream.connectedTwitchChans.map((v) => v.user.id),
		...storeStream.autoconnectChans.filter((v) => v.platform == "twitch").map((v) => v.id),
	]);
	if (ids.size == 0) return;
	const streams = await TwitchUtils.getCurrentStreamInfo([...ids]);
	const states: { [uid: string]: boolean } = {};
	streams.forEach((v) => (states[v.user_id] = true));
	liveStates.value = states;
}

/**
 * Is given entry pinned
 */
function isPinned(entry: ChannelEntry): boolean {
	return storeStream.autoconnectChans.some(
		(v) => v.id == entry.user.id && v.platform == entry.user.platform,
	);
}

/**
 * Is given entry a remote channel currently live
 */
function isLive(entry: ChannelEntry): boolean {
	return (
		entry.isRemoteChan && entry.platform == "twitch" && liveStates.value[entry.user.id] === true
	);
}

/**
 * Called when selecting a twitch user after searching for them
 */
async function onSelectUser(selected?: TwitchDataTypes.UserInfo): Promise<void> {
	if (selected) user.value = selected;
	if (!user.value) return;
	const ttUser = await storeUsers.getUserFrom(
		"twitch",
		user.value.id,
		user.value.id,
		user.value.login,
		user.value.display_name,
	);
	storeStream.connectToExtraChan(ttUser);
	void loadLiveStates();
	user.value = undefined;
	showForm.value = false;
}

/**
 * Called when selecting a connected channel to make it the current one
 */
function onSelectChannel(
	channelId: string,
	channelName: string,
	platform: TwitchatDataTypes.ChatPlatform,
): void {
	emit("update:name", channelName);
	emit("update:platform", platform);
	emit("update:modelValue", channelId);
	emit("change", channelId);
	close();
}

/**
 * Calle dwhen right clicking button.
 * Cycles through connected channels for faster switch
 */
function cycleChannel(event: MouseEvent): void {
	event.preventDefault();
	const list = connectedChannels.value;
	let index = list.findIndex((v) => v.user.id == currentChannelId.value);
	index = ++index % list.length;
	const channel = list[index];
	if (channel) {
		onSelectChannel(channel.user.id, channel.user.login, channel.platform);
	}
}

/**
 * Connect to given twitch channel
 */
function connect(target: TwitchatDataTypes.TwitchatUser): void {
	void storeStream.connectToExtraChan(target);
}

/**
 * Disconnect from given twitch channel.
 */
function disconnect(target: TwitchatDataTypes.TwitchatUser): void {
	if (storeStream.currentChatChannel.id === target.id) {
		const channel = channels.value[0];
		if (channel) {
			storeStream.currentChatChannel.id = channel.user.id;
			storeStream.currentChatChannel.name = channel.user.login;
			storeStream.currentChatChannel.platform = channel.platform;
		}
	}
	//Remember the user so the entry can still be rendered once disconnected
	pinnedUsers.value[target.platform + ":" + target.id] = target;
	void storeStream.disconnectFromExtraChan(target);
}

/**
 * Toggle pin states of an entry
 */
function togglePinState(entry: ChannelEntry): void {
	const pinned = !isPinned(entry);
	storeStream.setExtraChanAutoconnectState(entry.user, pinned);
}

/**
 * Opens the window
 */
async function open(event: MouseEvent): Promise<void> {
	loadLiveFollowing();
	void loadLiveStates();
	event.stopPropagation();
	event.preventDefault();
	if (expand.value) {
		onClickDOM(event);
		return;
	}
	expand.value = true;
	await nextTick();
	const holder = popin.value!;
	gsap.killTweensOf(holder);
	gsap.fromTo(
		holder,
		{ scaleY: 0 },
		{ duration: 0.25, scaleY: 1, ease: "back.out", delay: 0.05 },
	);
}

/**
 * Closes the window
 */
function close(): void {
	const holder = popin.value;
	if (!holder) return;
	gsap.killTweensOf(holder);
	gsap.to(holder, {
		duration: 0.1,
		scaleY: 0,
		clearProps: "scaleY",
		ease: "back.in",
		onComplete: () => {
			expand.value = false;
			showForm.value = false;
		},
	});
}

function connectYoutube(): void {
	YoutubeHelper.instance.connectToLiveByURL(youtubeUrl.value);
}

/**
 * Detects click outside of the window to close it
 */
function onClickDOM(e: MouseEvent): void {
	if (!expand.value) return;
	const holder = popin.value;
	if (!holder) return;

	let target = e.target as HTMLElement;
	while (target != document.body && target != holder && target != null) {
		target = target.parentElement as HTMLElement;
	}
	if (target === document.body) {
		close();
	}
}

onBeforeMount(() => {
	if (connectedChannels.value.findIndex((v) => v.user.id === props.modelValue) == -1) {
		currentChannelId.value = connectedChannels.value[0]!.user.id;
	} else {
		currentChannelId.value = props.modelValue;
	}

	loadLiveFollowing();
	clickHandler = (e: MouseEvent) => onClickDOM(e);
	document.addEventListener("click", clickHandler, true);
});

onBeforeUnmount(() => {
	document.removeEventListener("click", clickHandler, true);
});

watch(
	() => props.modelValue,
	() => {
		currentChannelId.value = props.modelValue;
	},
);

// make sure a pinned channel user is available
watch(
	() => storeStream.autoconnectChans.map((v) => v.platform + ":" + v.id),
	(keys) => {
		keys.forEach((key) => {
			if (pinnedUsers.value[key]) return;
			const [platform, id] = key.split(":") as [TwitchatDataTypes.ChatPlatform, string];
			storeUsers.getUserFrom(
				platform,
				id,
				id,
				undefined,
				undefined,
				(user) => {
					pinnedUsers.value[key] = user;
				},
				undefined,
				undefined,
				undefined,
				false,
			);
		});
	},
	{ immediate: true },
);
</script>

<style scoped lang="less">
.channelswitcher {
	position: relative;
	.channelEntry {
		gap: 0.25em;
		display: flex;
		flex-direction: row;
		.channelInfo {
			gap: 0.5em;
			display: flex;
			flex-direction: row;
			align-items: center;
			cursor: pointer;
			padding: 2px;
			padding-right: 5px;
			border-radius: var(--border-radius);
			color: var(--color-text);
			text-align: left;
			flex: 1;
			position: relative;
			border-radius: 2em;
			height: calc(25px + 4px);
			.avatar {
				width: 25px;
				height: 25px;
				border-radius: 50%;
				border: 2px solid currentColor;
			}
			&.live {
				&::after {
					content: "";
					width: 7px;
					height: 7px;
					border-radius: 50%;
					background-color: #f00;
					box-shadow: -2px 2px 3px #000;
					position: absolute;
					top: calc(50% - 0.75em);
					left: calc(2px + 1.2em);
				}
			}
			&.active {
				outline: 1px solid var(--color-secondary);
			}

			.platformIcon {
				height: 1em;
				max-width: 1em;
				flex-shrink: 0;
			}
			.pseudo {
				text-wrap: nowrap;
				flex-grow: 1;
			}
			&:hover {
				background-color: var(--background-color-fader);
			}
			&.selected {
				background-color: var(--color-primary-fader);
			}
			&:first-child {
				margin: 0 1.5em;
			}
		}
		.actionBt {
			flex-shrink: 0;
			width: 1.5em;

			&.off {
				opacity: 0.5;
			}
		}

		&.disconnected {
			.channelInfo {
				opacity: 0.5;
				cursor: default;
				//Keep live indicator red
				&:not(.live) {
					filter: grayscale(1);
				}
				&:hover {
					background-color: transparent;
				}
			}
		}
	}

	.popin {
		position: absolute;
		bottom: 100%;
		gap: 0.25em;
		display: flex;
		flex-direction: column;
		width: max-content;
		p > .icon {
			height: 1em;
			margin-right: 0.5em;
			vertical-align: middle;
		}

		.infos {
			font-style: italic;
			font-size: 0.85em;
			color: var(--color-secondary);
			white-space: pre-line;
			font-weight: normal;
		}
	}

	.current {
		cursor: pointer;
		.platformIcon {
			height: 15px;
			max-width: 15px;
			position: absolute;
			bottom: 0;
			right: -3px;
			background-color: var(--color-text-inverse);
			padding: 2px; // 2px 2px 3px;
			border-radius: 50%;
		}
		.avatar {
			width: 1.5em;
			height: 1.5em;
			border-radius: 50%;
			border: 2px solid currentColor;
			transition: all 0.1s;
		}

		&:hover {
			.avatar {
				transform: scale(1.1);
				filter: brightness(1.2);
			}
		}
	}

	.head {
		white-space: pre-line;
	}
}
</style>
