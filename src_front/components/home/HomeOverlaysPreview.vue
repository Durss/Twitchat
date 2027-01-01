<template>
	<div class="homeoverlayspreview" role="img" :aria-label="t('home.overlays.mock.label')">
		<div class="streamInner">
			<div class="overlayCounter">
				<span>{{ t("home.overlays.mock.deaths") }}</span>
				<span class="sep">|</span>
				<strong>12</strong>
			</div>

			<div class="overlayTimer"><Icon name="timer" /><span>04:59</span></div>

			<div class="overlayPoll">
				<div class="overlayPollProgress"></div>
				<div class="overlayPollTitle">
					{{ t("home.overlays.mock.poll_title") }}
				</div>
				<div class="overlayPollChoice">
					<span class="overlayPollIndex">1</span>
					<div class="overlayPollChoiceContent">
						<div class="overlayPollLabel">
							{{ t("home.overlays.mock.poll_choice1") }}
						</div>
						<div class="overlayPollBar blue"><span>62%</span></div>
					</div>
				</div>
				<div class="overlayPollChoice">
					<span class="overlayPollIndex">2</span>
					<div class="overlayPollChoiceContent">
						<div class="overlayPollLabel">
							{{ t("home.overlays.mock.poll_choice2") }}
						</div>
						<div class="overlayPollBar pink"><span>38%</span></div>
					</div>
				</div>
			</div>

			<div class="overlayHighlight">
				<span class="overlayAvatar">L</span>
				<span class="overlayHighlightContent">
					<span class="overlayHighlightUser"
						><Icon name="twitch" class="overlayTwitchIcon" />Lou_draws</span
					>
					<span>{{ t("home.preview.msg_raid") }}</span>
				</span>
			</div>

			<div class="overlayMusic">
				<img class="overlayCover" :src="getAsset('img/musicExampleCover.jpg')" />
				<span class="overlayMusicInfo">
					<span class="overlayMusicTitles">
						<span class="overlayTrack">Mitchiri Neko march</span>
						<span class="overlayArtist">Mitchiri Neko</span>
					</span>
					<span class="overlayMusicProgress"><span></span></span>
				</span>
			</div>

			<div class="overlayAd">
				<span class="overlayAdLabel">{{ t("home.overlays.mock.ad") }}</span>
				<span class="overlayAdBar"></span>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import { asset } from "@/composables/useAsset.js";
import { useI18n } from "vue-i18n";

const { t } = useI18n();
const { getAsset } = asset();
</script>

<style scoped lang="less">
@scale: var(--scale);

.homeoverlayspreview {
	position: relative;
	aspect-ratio: 16 / 9;
	overflow: hidden;
	border: 0.2em solid #eeeeee;
	border-radius: 1.2em;
	background-color: var(--color-primary-dark);
	box-shadow: 0.5em 0.75em 0 var(--home-shadow);
	container-type: inline-size;
	text-align: left;
	color: #101010;
	line-height: 1.25;
	background-image: url("../../assets/img/homepage/grain.png");

	&::before {
		content: "";
		background-image: url("/twitchat.svg");
		background-repeat: no-repeat;
		background-position: center;
		background-size: 50%;
		width: 100%;
		height: 100%;
		position: absolute;
		opacity: 0.2;
	}

	// Everything inside scales with the screen width.
	// @scale equals 1px when the screen is 900px wide.
	.streamInner {
		--scale: calc(100cqw / 900);
		position: absolute;
		inset: 0;
		font-size: calc(@scale * 14);
		& > * {
			position: absolute;
			background-color: #ffffff;
		}
	}

	.overlayCounter {
		top: calc(@scale * 10);
		left: calc(@scale * 10);
		display: inline-flex;
		align-items: center;
		padding: calc(@scale * 12) calc(@scale * 14);
		border-radius: calc(@scale * 8);
		font-size: calc(@scale * 22);
		box-shadow: 0 0 calc(@scale * 10) #000000;
		.sep {
			margin: 0 0.25em;
		}
		strong {
			font-variant-numeric: tabular-nums;
		}
	}

	.overlayTimer {
		top: 0;
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		align-items: center;
		gap: calc(@scale * 6);
		padding: calc(@scale * 8) calc(@scale * 10);
		border-radius: 0 0 calc(@scale * 8) calc(@scale * 8);
		color: #18181b;
		font-size: calc(@scale * 20);
		font-variant-numeric: tabular-nums;
		box-shadow: 0 0 calc(@scale * 10) #000000;
		.icon {
			height: calc(@scale * 20);
		}
	}

	.overlayPoll {
		top: calc(@scale * 20);
		right: calc(@scale * 20);
		width: calc(@scale * 250);
		padding: calc(@scale * 16) calc(@scale * 12) calc(@scale * 12);
		border-radius: calc(@scale * 8);
		overflow: hidden;
		.overlayPollProgress {
			position: absolute;
			top: 0;
			left: 0;
			width: 70%;
			height: calc(@scale * 6);
			background-color: #387aff;
		}
		.overlayPollTitle {
			margin-bottom: calc(@scale * 6);
			text-align: center;
			font-size: calc(@scale * 18);
			font-weight: 700;
		}
		.overlayPollChoice {
			display: flex;
			align-items: center;
			gap: calc(@scale * 6);
			&:not(:last-child) {
				margin-bottom: calc(@scale * 8);
			}
		}
		.overlayPollIndex {
			display: flex;
			align-items: center;
			justify-content: center;
			flex-shrink: 0;
			width: calc(@scale * 22);
			height: calc(@scale * 22);
			border-radius: 50%;
			background-color: #387aff;
			color: #ffffff;
			font-size: calc(@scale * 13);
			font-weight: 700;
		}
		.overlayPollChoiceContent {
			flex: 1;
			min-width: 0;
		}
		.overlayPollLabel {
			margin-bottom: calc(@scale * 3);
			font-weight: 700;
		}
		.overlayPollBar {
			display: flex;
			justify-content: flex-end;
			align-items: center;
			padding: calc(@scale * 3) calc(@scale * 4);
			border-radius: calc(@scale * 8);
			span {
				padding: calc(@scale * 2) calc(@scale * 6);
				border-radius: calc(@scale * 6);
				background-color: rgba(0, 0, 0, 0.5);
				color: #ffffff;
				font-size: calc(@scale * 11);
			}
			&.blue {
				background-color: rgba(56, 122, 255, 0.2);
				background-image: linear-gradient(to right, #387aff 62%, transparent 62%);
			}
			&.pink {
				background-color: rgba(245, 14, 155, 0.2);
				background-image: linear-gradient(to right, #f50e9b 38%, transparent 38%);
			}
		}
	}

	.overlayHighlight {
		left: 0;
		bottom: calc(@scale * 40);
		display: flex;
		align-items: flex-start;
		max-width: calc(@scale * 340);
		padding: calc(@scale * 12) calc(@scale * 14);
		border-radius: 0 calc(@scale * 8) calc(@scale * 8) 0;
		font-size: calc(@scale * 15);
		box-shadow: 0 0 calc(@scale * 10) #000000;
		.overlayAvatar {
			display: flex;
			align-items: center;
			justify-content: center;
			flex-shrink: 0;
			width: calc(@scale * 42);
			height: calc(@scale * 42);
			margin-right: calc(@scale * 8);
			border-radius: 50%;
			background-color: #b48cff;
			color: #ffffff;
			font-weight: 700;
		}
		.overlayHighlightContent {
			display: flex;
			flex-direction: column;
			gap: calc(@scale * 2);
		}
		.overlayHighlightUser {
			display: flex;
			align-items: center;
			gap: calc(@scale * 5);
			font-weight: 700;
		}
		.overlayTwitchIcon {
			height: calc(@scale * 14);
			color: var(--color-twitch);
		}
	}

	.overlayMusic {
		right: calc(@scale * 16);
		bottom: calc(@scale * 34);
		display: flex;
		width: calc(@scale * 260);
		height: calc(@scale * 64);
		overflow: hidden;
		border-radius: calc(@scale * 8);
		background-color: #18181b;
		color: #eeeeee;
		.overlayCover {
			display: flex;
			align-items: center;
			justify-content: center;
			flex-shrink: 0;
			width: calc(@scale * 64);
			height: calc(@scale * 64);
			background-color: #2b5d8a;
			color: #ffffff;
			.icon {
				height: calc(@scale * 24);
			}
		}
		.overlayMusicInfo {
			flex: 1;
			min-width: 0;
			display: flex;
			flex-direction: column;
			padding: 0 calc(@scale * 6);
		}
		.overlayMusicTitles {
			flex: 1;
			display: flex;
			flex-direction: column;
			justify-content: center;
			font-weight: 700;
			line-height: 1.2;
		}
		.overlayTrack {
			font-size: calc(@scale * 17);
		}
		.overlayArtist {
			font-size: calc(@scale * 13);
		}
		.overlayMusicProgress {
			display: block;
			height: calc(@scale * 4);
			margin-bottom: calc(@scale * 6);
			background-color: rgba(255, 255, 255, 0.15);
			span {
				display: block;
				width: 40%;
				height: 100%;
				background-color: #008667;
			}
		}
	}

	.overlayAd {
		left: 0;
		bottom: 0;
		width: 62%;
		display: flex;
		flex-direction: column;
		background-color: transparent !important;
		.overlayAdLabel {
			align-self: flex-end;
			padding: calc(@scale * 5) calc(@scale * 9);
			border-radius: calc(@scale * 8) calc(@scale * 8) 0 0;
			background-color: var(--color-secondary);
			color: #ffffff;
			font-variant-numeric: tabular-nums;
		}
		.overlayAdBar {
			display: block;
			height: calc(@scale * 5);
			background-color: var(--color-secondary);
		}
	}
}
</style>
