<template>
	<div
		class="pollrenderer"
		v-show="showContent"
		:class="{
			['position-' + props.placement]: true,
			win: props.showWinner,
			contentHidden,
		}"
		id="holder"
		ref="rootEl"
	>
		<div id="progress" class="progress" ref="progress" v-show="props.showTimer"></div>
		<h1 id="title" v-if="props.title || props.platform">
			<Icon
				id="title_platform"
				class="platform"
				v-if="props.platform"
				:name="props.platform"
				:theme="props.platform"
			/>{{ props.title }}
		</h1>
		<div id="list" class="list" v-if="props.mode == 'list'">
			<div
				id="list_choice"
				class="choice"
				:class="getWinClasses(c)"
				v-for="(c, index) in props.entries"
				:key="props.pollId + '_' + c.id"
				ref="bar"
			>
				<div class="index" v-if="props.showIndex !== false">
					<span>{{ index + 1 }}</span>
				</div>
				<div class="subContent">
					<h2 id="list_choice_label" v-if="props.showLabels">{{ c.label }}</h2>
					<div class="bar" id="list_choice_bar" :style="getAnswerStyles(c)">
						<div class="details" id="list_choice_bar_details">
							<span
								id="list_choice_bar_details_percent"
								class="percent"
								v-if="props.showPercent"
								>{{ getPercent(c).toFixed(0) }}%</span
							>
							<span
								id="list_choice_bar_details_votes"
								class="votes"
								v-if="props.showVoters"
								><Icon name="user" class="icon" />{{ c.voters ?? c.votes }}</span
							>
							<span
								id="list_choice_bar_details_points"
								class="points"
								v-if="props.showVotes"
								><Icon name="channelPoints" class="icon" />{{ c.votes }}</span
							>
						</div>
					</div>
				</div>
			</div>
		</div>
		<div id="line" class="battle" v-else ref="holder">
			<div id="line_labelList" class="labels" v-if="props.showLabels">
				<h2
					id="line_labelList_label"
					class="outcomeTitle"
					:class="getWinClasses(c)"
					v-for="(c, index) in props.entries"
					:style="{ flexBasis: getPercent(c) + '%' }"
				>
					<div class="index" v-if="props.showIndex !== false">
						<span>{{ index + 1 }}</span>
					</div>
					<div class="label">{{ c.label }}</div>
				</h2>
			</div>
			<div class="chunks" id="line_bar" ref="bar">
				<div
					id="line_bar_item"
					class="chunk"
					:class="getWinClasses(c)"
					v-for="(c, index) in props.entries"
					:style="{ flexBasis: getPercent(c) + '%' }"
				>
					<div class="details" id="line_bar_item_details">
						<span
							id="line_bar_item_details_percent"
							class="percent"
							v-if="props.showPercent"
							>{{ getPercent(c).toFixed(0) }}%</span
						>
						<span id="line_bar_item_details_votes" class="votes" v-if="props.showVoters"
							><Icon name="user" class="icon" />{{ c.voters ?? c.votes }}</span
						>
						<span
							id="line_bar_item_details_points"
							class="points"
							v-if="props.showVotes"
							><Icon name="channelPoints" class="icon" />{{ c.votes }}</span
						>
					</div>
				</div>
			</div>
		</div>
		<div id="counter" class="counter" v-if="props.currentPollIndex">
			<Icon name="poll" class="icon" /> {{ props.currentPollIndex }}
		</div>
	</div>
</template>

<script setup lang="ts">
import Icon from "@/components/Icon.vue";
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import gsap from "gsap";
import type { CSSProperties } from "vue";
import { nextTick, onMounted, ref, useTemplateRef, watch } from "vue";

type Entry = TwitchatDataTypes.MessagePollDataChoice & { voters?: number };

const props = withDefaults(
	defineProps<{
		open: boolean;
		showTimer: boolean;
		showLabels: boolean;
		showPercent: boolean;
		showVotes: boolean;
		showVoters: boolean;
		showWinner: boolean;
		showIndex?: boolean;
		resultDuration_s: number;
		title: string;
		placement: TwitchatDataTypes.ScreenPosition;
		mode: "list" | "line";
		entries: Entry[];
		duration: number;
		startedAt: number;
		pollId?: string;
		winningId?: string;
		platform?: TwitchatDataTypes.ChatPlatform;
		/**
		 * Should content be visible ?
		 * Used to fade out/in content when cycling between polls
		 */
		contentVisible?: boolean;
		/**
		 * Text displayed at the bottom left, like "1/3" when cycling between polls
		 */
		currentPollIndex?: string;
	}>(),
	{
		showIndex: false,
		contentVisible: true,
	},
);

defineEmits<{ close: [] }>();

const rootEl = useTemplateRef("rootEl");
const progress = useTemplateRef("progress");
const bar = useTemplateRef("bar");
const holder = useTemplateRef("holder");

// Do not show poll on build so it doesn't show up when starting a poll
// while requesting to only show the result
const showContent = ref(false);
const contentHidden = ref(false);

/**
 * Window size when its content got hidden, to resize it from there
 */
let prevSizes: { width: number; height: number } | null = null;
/**
 * Incremented on each content visibility change to cancel the pending one
 */
let swapId: number = 0;

onMounted(() => {
	if (props.open) doOpen();
	watch(
		() => props.open,
		(v) => {
			if (v) doOpen();
			else doClose();
		},
	);

	watch(
		() => props.showWinner,
		async (v) => {
			if (v) doResult();
		},
	);

	watch(
		() => props.contentVisible,
		(v) => {
			if (v) showSwappedContent();
			else hideContent();
		},
	);
});

function getWinClasses(c: Entry): string[] {
	if (props.winningId) {
		return c.id == props.winningId ? ["win"] : [];
	}
	let res: string[] = [];
	if (props.showWinner) {
		let max = 0;
		props.entries.forEach((v) => (max = Math.max(max, v.votes)));
		if (c.votes >= max) res.push("win");
	}
	return res;
}

function getAnswerStyles(c: Entry): CSSProperties {
	return {
		backgroundSize: `${getPercent(c, true)}% 100%`,
	};
}

function getPercent(c: Entry, barSizeTarget: boolean = false): number {
	let maxVotes = 0;
	let totalVotes = 0;
	for (let i = 0; i < props.entries.length; i++) {
		totalVotes += props.entries[i]!.votes;
		maxVotes = Math.max(maxVotes, props.entries[i]!.votes);
	}
	if (totalVotes == 0) {
		if (props.mode == "list") return 0;
		return 100 / props.entries.length;
	}
	if (props.mode == "list" && barSizeTarget) totalVotes = maxVotes;
	return Math.round((c.votes / Math.max(1, totalVotes)) * 100);
}

async function doOpen(): Promise<void> {
	showContent.value = true;
	await nextTick();
	// Cancel any content swap, the window opens with its content
	swapId++;
	prevSizes = null;
	contentHidden.value = false;

	return new Promise((resolve) => {
		const el = rootEl.value!;
		gsap.killTweensOf(el);
		// Leftovers of an interrupted resize
		el.style.removeProperty("width");
		el.style.removeProperty("height");

		const items = getItems();
		// Clear the widths locked by a previous opening before measuring,
		// the renderer may have been reused for another poll
		if (props.mode == "list") items.forEach((item) => item.removeAttribute("style"));
		const width = getItemsWidth(items);

		gsap.fromTo(
			el,
			{ scale: 0 },
			{ scale: 1, duration: 0.5, ease: "back.out", clearProps: true },
		);

		startProgress();

		if (props.mode == "list") {
			gsap.killTweensOf(items);
			// gsap.from(items, {y:"-50px", scaleY:0, ease:"back.out", delay:.1, duration:.5, stagger:.1, clearProps:true});
			gsap.fromTo(
				items,
				{ width: 0 },
				{
					ease: "back.out",
					delay: 0.25,
					duration: 0.5,
					width,
					stagger: 0.05,
					onComplete: () => {
						items.forEach((item) => {
							item.style.width = width + "px";
							item.style.minWidth = width + "px";
						});
						resolve();
					},
				},
			);
		} else {
			gsap.from(holder.value, {
				scaleX: 0,
				ease: "back.out",
				delay: 0.1,
				duration: 0.5,
				clearProps: true,
				onComplete: resolve,
			});
		}
	});
}

async function doResult(): Promise<void> {
	return new Promise((resolve) => {
		const duration = props.resultDuration_s || 5;
		const progressBar = progress.value;
		if (duration > 0) {
			gsap.killTweensOf(progressBar);
			if (progressBar) {
				progressBar.removeAttribute("style");
				gsap.fromTo(
					progressBar,
					{ width: "100%" },
					{
						duration,
						ease: "none",
						width: "0%",
						onComplete: () => {
							resolve();
						},
					},
				);
			}
		} else {
			resolve();
		}
	});
}

async function doClose(): Promise<void> {
	return new Promise((resolve) => {
		gsap.to(rootEl.value, { scale: 0, duration: 0.5, ease: "back.in", onComplete: resolve });
	});
}

/**
 * "bar" is a list of elements in "list" mode, a single element in "line" mode
 */
function getItems(): HTMLElement[] {
	if (Array.isArray(bar.value)) return bar.value;
	return bar.value ? [bar.value] : [];
}

/**
 * Width the list items are locked to once displayed.
 * Uses offsetWidth as the window may still be scaled down by doClose()
 */
function getItemsWidth(items: HTMLElement[]): number {
	return Math.max(300, items[0]?.offsetWidth ?? 0);
}

/**
 * Animates the progress bar for the remaining time of the poll.
 * Not for results, doResult() handles it.
 */
function startProgress(): void {
	const progressBar = progress.value;
	if (!progressBar || props.showWinner || props.duration <= 0) return;
	const timeSpent = Math.min(props.duration, Date.now() - props.startedAt);
	const percentRemaining = 1 - timeSpent / props.duration;
	const duration = props.duration * percentRemaining;
	gsap.killTweensOf(progressBar);
	gsap.fromTo(
		progressBar,
		{ width: percentRemaining * 100 + "%" },
		{ duration: duration / 1000, ease: "none", width: "0%" },
	);
}

/**
 * Fades the content out and remembers the window size
 */
function hideContent(): void {
	swapId++;
	const el = rootEl.value;
	if (!el) return;
	// Keep the size of a resize in progress, and finish the opening animations,
	// their "clearProps" and width locks would mess with the next content
	gsap.killTweensOf(el, "width,height");
	const targets = [el, holder.value, ...getItems()].filter((v) => v != null);
	gsap.getTweensOf(targets).forEach((t) => t.progress(1));
	const style = getComputedStyle(el);
	prevSizes = { width: parseFloat(style.width), height: parseFloat(style.height) };
	contentHidden.value = true;
}

/**
 * Resize window when fading from 1 poll to another to fit new poll's sizes
 * before showing it
 */
async function showSwappedContent(): Promise<void> {
	const id = ++swapId;
	await nextTick();
	const el = rootEl.value;
	const from = prevSizes;
	if (id !== swapId || !el) return;
	prevSizes = null;

	// Lay the new content out like doOpen() leaves it, then measure it
	const items = getItems();
	if (props.mode == "list") {
		items.forEach((item) => item.removeAttribute("style"));
		const width = getItemsWidth(items);
		items.forEach((item) => {
			item.style.width = width + "px";
			item.style.minWidth = width + "px";
		});
	}
	el.style.removeProperty("width");
	el.style.removeProperty("height");
	const style = getComputedStyle(el);
	const to = { width: parseFloat(style.width), height: parseFloat(style.height) };

	if (from && (Math.abs(from.width - to.width) > 1 || Math.abs(from.height - to.height) > 1)) {
		await new Promise<void>((resolve) => {
			gsap.fromTo(el, from, {
				...to,
				duration: 0.3,
				ease: "power2.inOut",
				clearProps: "width,height",
				onComplete: resolve,
			});
		});
		if (id !== swapId) return;
	}

	startProgress();
	contentHidden.value = false;
}
</script>

<style scoped lang="less">
.pollrenderer {
	--color1: #387aff;
	--color1-fade: #387aff33;
	--color2: #f50e9b;
	--color2-fade: #f50e9b33;
	--colorProgress: var(--color1);
	--value-text: var(--color-light);
	--value-bg: rgba(0, 0, 0, 0.5);

	background-color: var(--color-light);
	position: absolute;
	padding: 1em;
	border-radius: var(--border-radius);
	display: flex;
	flex-direction: column;
	justify-content: center;
	align-items: center;
	overflow: hidden;
	transform-origin: center center;
	min-width: 20em;

	& > * {
		transition: opacity 0.25s;
	}

	&.contentHidden > * {
		opacity: 0 !important;
	}

	.counter {
		text-align: center;
		font-size: 0.9em;
		font-weight: bold;
		font-variant-numeric: tabular-nums;
		opacity: 0.5;
		margin-top: 0.5em;
		margin-bottom: -0.5em;
		.icon {
			height: 1em;
			margin-right: 0.25em;
		}
	}

	.progress {
		width: 100%;
		height: 0.5em;
		background-color: var(--colorProgress);
		position: absolute;
		top: 0;
		left: 0;
	}

	h1 {
		text-align: center;
		margin-bottom: 0.25em;
		display: inline-block;
		overflow: hidden;
		word-break: break-word;
		max-width: 300px;
		line-height: 1.2em;

		.platform {
			height: 1em;
			margin-right: 0.25em;
			vertical-align: middle;
		}
	}

	.battle {
		width: 100%;
		max-width: min(80vw, 800px);
		overflow: hidden;
		.labels {
			display: flex;
			flex-direction: row;
			margin-bottom: 0.25em;
			text-align: center;
			.outcomeTitle {
				gap: 0.5em;
				display: flex;
				align-items: center;
				transition: flex-basis 0.3s;
				min-width: 2px;
				.label {
					overflow: hidden;
					text-overflow: ellipsis;
					white-space: nowrap;
					line-height: 1.2em;
				}
			}
			.outcomeTitle:first-child:nth-last-child(2),
			.outcomeTitle:first-child:nth-last-child(2) ~ .outcomeTitle {
				flex-basis: 50% !important;
				&:first-child {
					text-align: left;
				}
				&:last-child {
					text-align: right;
				}
			}
		}

		.chunks {
			display: flex;
			flex-direction: row;
			flex-direction: row;
			border-radius: var(--border-radius);
			overflow: hidden;
			width: 100%;
			transform-origin: top center;
			.chunk {
				flex: 1;
				transition: flex-basis 0.3s;
				display: flex;
				flex-direction: row;
				align-items: center;
				justify-content: center;
				overflow: hidden;
				padding: 0.5em 0;
				&:nth-child(odd) {
					background-color: var(--color1);
				}
				&:nth-child(even) {
					background-color: var(--color2);
				}
			}
		}
	}

	.index {
		display: flex;
		align-items: center;
		justify-content: center;
		font-weight: bold;
		flex-shrink: 0;
		width: 1.5em;
		height: 1.5em;
		border-radius: 50%;
		background-color: var(--color1);
		color: var(--color-light);
		span {
			filter: drop-shadow(-2px 0 0 var(--color1)) drop-shadow(2px 0 0 var(--color1))
				drop-shadow(0 -2px 0 var(--color1)) drop-shadow(0 2px 0 var(--color1));
		}
	}

	.list {
		align-self: stretch;
		.choice {
			width: 100%;
			gap: 0.5em;
			display: flex;
			flex-direction: row;
			align-items: center;
			transform-origin: top center;
			margin: auto;

			.subContent {
				width: 100%;
				display: flex;
				flex-direction: column;
				align-items: stretch;
				transform-origin: top center;
				margin: auto;
				&:not(:last-child) {
					margin-bottom: 0.75em;
				}
				h2 {
					margin-bottom: 0.25em;
					word-break: break-word;
					overflow: hidden;
					text-overflow: ellipsis;
					white-space: nowrap;
					line-height: 1.2em;
				}
				.bar {
					min-height: 1em;
					flex-grow: 1;
					border-radius: var(--border-radius);
					padding: 0.25em 0.5em;
					font-size: 1em;
					color: var(--value-text);
					transition: background-size 0.3s;
					background: linear-gradient(to right, var(--color1) 100%, var(--color1) 100%);
					background-color: var(--color1-fade);
					background-repeat: no-repeat;
					display: flex;
					justify-content: flex-end;
					align-items: center;
				}
			}
		}
		.choice:first-child:nth-last-child(2):nth-child(2),
		.choice:first-child:nth-last-child(2) ~ .choice {
			.bar {
				transition: background-size 0.3s;
				background: linear-gradient(to right, var(--color2) 100%, var(--color2) 100%);
				background-color: var(--color2-fade);
				background-repeat: no-repeat;
			}
		}
	}

	.details {
		display: flex;
		flex-direction: row;
		color: var(--value-text);
		justify-content: center;

		.percent,
		.votes,
		.points {
			display: flex;
			flex-direction: row;
			align-items: center;
			padding: 0.4em 0.5em;
			border-radius: var(--border-radius);
			background-color: var(--value-bg);
			font-size: 0.8em;
			flex-shrink: 0;
			font-variant-numeric: tabular-nums;

			&:not(:last-child) {
				margin-right: 0.25em;
			}

			.icon {
				height: 1em;
				margin-right: 0.25em;
			}
		}
	}

	// transition: transform .25s, top .25s, right .25s, bottom .25s, left .25s;
	&.position-tl {
		top: 2em;
		left: 2em;
	}

	&.position-t {
		top: 2em;
		left: 50%;
		transform: translateX(-50%);
	}

	&.position-tr {
		top: 2em;
		right: 2em;
	}

	&.position-l {
		top: 50%;
		left: 2em;
		transform: translateY(-50%);
	}

	&.position-m {
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
	}

	&.position-r {
		top: 50%;
		right: 2em;
		transform: translateY(-50%);
	}

	&.position-bl {
		bottom: 2em;
		left: 2em;
	}

	&.position-b {
		bottom: 2em;
		left: 50%;
		transform: translateX(-50%);
	}

	&.position-br {
		bottom: 2em;
		right: 2em;
	}

	&.win {
		.list {
			.choice {
				transition: opacity 0.25s;
				opacity: 0.5;
				.bar {
					background-color: var(--color1-fade);
				}
				&.win {
					opacity: 1;
					position: relative;
					overflow: visible;
					&::before {
						content: "✔";
						position: absolute;
						transform: translate(-120%, 0%);
					}
				}
			}
		}

		.battle {
			.labels {
				.outcomeTitle {
					transition: opacity 0.25s;
					opacity: 0.5;
					&.win {
						opacity: 1;
					}
				}
			}

			.chunks {
				.chunk {
					transition: opacity 0.25s;
					opacity: 0.5;
					&.win {
						opacity: 1;
					}
				}
			}
		}
	}
}
</style>
