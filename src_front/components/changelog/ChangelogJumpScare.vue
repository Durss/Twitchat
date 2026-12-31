<template>
	<RewardListItem class="changelogjumpscare" :reward="fakeReward" :manageable="true" inert />
</template>

<script setup lang="ts">
import { asset } from "@/composables/useAsset";
import type { TwitchDataTypes } from "@/types/twitch/TwitchDataTypes";
import RewardListItem from "../chatform/RewardListItem.vue";

const defaultRewardImg = asset().getAsset("icons/channelPoints.svg");
const fakeReward: TwitchDataTypes.Reward = {
	background_color: "#008667",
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
.changelogjumpscare {
	:deep(.jumpscare) {
		outline: 2px solid red;
		padding: 0.25em 0.5em;
		border-radius: 0.25em;
	}
}
</style>
