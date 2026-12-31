<template>
	<div class="changelogsection">
		<h2 class="sectionTitle" v-if="section.title">
			<Icon
				v-if="section.icon"
				:name="section.icon"
				:forceFill="section.icon != 'youtube_jewels'"
			/>
			<span>{{ section.title }}</span>
		</h2>

		<div class="description" v-if="section.description" v-html="section.description"></div>

		<TTButton
			v-if="section.action"
			:icon="section.action.icon ?? 'test'"
			:light="premium"
			:premium="premium"
			@click="onAction(section.action)"
			>{{ section.action.label }}</TTButton
		>

		<div class="demo" v-if="(section.video || section.image) && active">
			<img v-if="section.image" :src="section.image" lazy />
			<div v-if="section.video && !videoPlaying" class="placeholder">
				<Icon name="play" />
			</div>
			<video
				@click="($event) => ($event.target as HTMLVideoElement).play()"
				v-if="section.video"
				lazy
				:src="section.video"
				autoplay
				loop
				controls
				@loadstart="videoPlaying = false"
				@playing="videoPlaying = true"
			></video>
		</div>

		<component v-if="section.demo && active" :is="demos[section.demo]" />
	</div>
</template>

<script setup lang="ts">
import { storeParams as useStoreParams } from "@/store/params/storeParams";
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import { ref, type Component } from "vue";
import Icon from "../Icon.vue";
import TTButton from "../TTButton.vue";
import ChangelogBidwar from "./ChangelogBidwar.vue";
import ChangelogCommandParams from "./ChangelogCommandParams.vue";
import ChangelogJumpScare from "./ChangelogJumpScare.vue";
import ChangelogPlaceholders from "./ChangelogPlaceholders.vue";
import ChangelogStreamDeck from "./ChangelogStreamDeck.vue";
import ChangelogStreamloots from "./ChangelogStreamloots.vue";
import ChangelogStreamPrefix from "./ChangelogStreamPrefix.vue";
import ChangelogYoutubeJewels from "./ChangelogYoutubeJewels.vue";

defineProps<{
	section: TwitchatDataTypes.ChangelogSection;
	/**
	 * Is the parent slide the one currently displayed?
	 * Medias and demos are only mounted when it is
	 */
	active: boolean;
	premium?: boolean;
}>();

const storeParams = useStoreParams();
const videoPlaying = ref(false);

/**
 * Components that can be displayed from the "demo" field of a section
 */
const demos: Record<TwitchatDataTypes.ChangelogDemo, Component> = {
	bidWar: ChangelogBidwar,
	commandParams: ChangelogCommandParams,
	jumpScare: ChangelogJumpScare,
	placeholders: ChangelogPlaceholders,
	streamDeck: ChangelogStreamDeck,
	streamloots: ChangelogStreamloots,
	streamPrefix: ChangelogStreamPrefix,
	youtubeJewels: ChangelogYoutubeJewels,
};

function onAction(action: TwitchatDataTypes.ChangelogAction): void {
	if (action.modal) storeParams.openModal(action.modal);
	else if (action.param) storeParams.openParamsPage(action.param, action.subparam);
}
</script>

<style scoped lang="less">
.changelogsection {
	gap: 1em;
	display: flex;
	flex-direction: column;
	align-items: center;
	width: 100%;

	// Separator between the sections of a slide
	& + & {
		padding-top: 1em;
		border-top: 1px solid var(--splitter-color);
	}

	.sectionTitle {
		gap: 0.5em;
		display: flex;
		flex-direction: row;
		align-items: center;
		font-weight: bold;
		font-size: 1.5em;
		line-height: 1.25em;

		.icon {
			height: 1em;
		}
	}

	.description {
		text-align: left;
		font-size: 1em;
		line-height: 1.5em;
		white-space: pre-line;

		max-width: 100%;
	}

	.demo {
		max-width: calc(100% - 2em);
		// max-height: 400px;
		transition: all 0.5s;
		overflow: hidden;
		border-radius: var(--border-radius);
		position: relative;
		&:hover {
			max-height: 550px;
			max-width: 100%;
		}

		video,
		img {
			z-index: 1;
			width: 100%;
			position: relative;
		}

		video {
			cursor: pointer;
		}

		.placeholder {
			position: absolute;
			z-index: 0;
			width: 100%;
			height: 100%;
			display: flex;
			align-items: center;
			justify-content: center;
			background-color: var(--grayout);

			.icon {
				height: 4em;
			}
		}
	}
}
</style>
