<template>
	<div :class="classes">
		<div class="fill" :style="barStyles"></div>
		<div
			class="timer"
			ref="timer"
			:style="timerStyles"
			v-if="currentPercent < 1 && props.duration != undefined && !props.noLabel"
		>
			{{ timeLeft }}
		</div>
	</div>
</template>

<script setup lang="ts">
import Utils from "@/utils/Utils";
import type { CSSProperties } from "vue";
import { computed, onBeforeUnmount, ref, watch } from "vue";

const props = withDefaults(
	defineProps<{
		percent?: number;
		duration?: number;
		startedAt?: number;
		secondary?: boolean;
		premium?: boolean;
		alert?: boolean;
		light?: boolean;
		noLabel?: boolean;
		thick?: boolean;
	}>(),
	{
		percent: 0,
		duration: 1,
		secondary: false,
		premium: false,
		alert: false,
		light: false,
		noLabel: false,
		thick: false,
	},
);

const timer = ref<HTMLElement>();
const now = ref(Date.now());
let rafId = -1;

const currentPercent = computed(() =>
	props.startedAt === undefined
		? props.percent
		: (now.value - props.startedAt) / Math.max(1, props.duration),
);

const timeLeft = computed(() =>
	Utils.formatDuration(props.duration * Math.max(0, Math.min(1, 1 - currentPercent.value))),
);

const elapsedPercent = computed(() => Math.max(0, Math.min(1, 1 - currentPercent.value)));

const classes = computed(() => {
	const list = ["progressbar"];
	if (props.secondary !== false) list.push("secondary");
	if (props.premium !== false) list.push("premium");
	if (props.alert !== false) list.push("alert");
	if (props.light !== false) list.push("light");
	if (props.thick !== false) list.push("thick");
	return list;
});

const barStyles = computed<CSSProperties>(() => {
	return {
		transform: `scaleX(${elapsedPercent.value * 100}%)`,
	};
});

const timerStyles = computed<CSSProperties>(() => {
	if (timer.value) {
		const parent = timer.value.parentElement!.getBoundingClientRect();
		const bounds = timer.value.getBoundingClientRect();
		const barSize = elapsedPercent.value * parent.width;
		let px = barSize - bounds.width;
		const offset = -px / bounds.width;
		if (px < 0) px -= barSize - bounds.width;
		return {
			right: "auto",
			transform: "translateX(" + px + "px)",
			backgroundPositionX: offset > 0 ? offset * 100 + "%" : "0%",
		};
	} else {
		return {
			right: currentPercent.value * 100 + "%",
		};
	}
});

function renderFrame(): void {
	now.value = Date.now();
	if (currentPercent.value >= 1) return;
	rafId = requestAnimationFrame(renderFrame);
}

watch(
	() => [props.startedAt, props.duration],
	() => {
		cancelAnimationFrame(rafId);
		if (props.startedAt !== undefined) renderFrame();
	},
	{ immediate: true },
);

onBeforeUnmount(() => {
	cancelAnimationFrame(rafId);
});
</script>

<style scoped lang="less">
.progressbar {
	height: 2px;
	width: 100%;
	@bg: var(--grayout);
	background: @bg;
	position: relative;
	@shadow: 0 2px 2px rgba(0, 0, 0, 0.5);
	flex-shrink: 0;
	pointer-events: none;

	.fill {
		box-shadow: @shadow;
		height: 2px;
		width: 100%;
		background-color: var(--color-primary);
		transform-origin: left;
		will-change: transform;
		position: absolute;
	}

	.timer {
		position: absolute;
		font-family: var(--font-roboto);
		color: var(--color-light);
		top: 0;
		font-size: 0.8em;
		padding: 2px 5px;
		border-bottom-left-radius: var(--border-radius);
		border-bottom-right-radius: var(--border-radius);
		box-shadow: @shadow;
		transform: translateX(0);
		will-change: transform;
		@c: var(--color-primary);
		background-color: @c;
		background: linear-gradient(90deg, @c 0%, @c 50%, @bg 50%, @bg 100%);
		background-size: 200% 100%;
	}

	&.thick {
		height: 4px;
		.fill {
			box-shadow: @shadow;
			height: 4px;
		}
		.timer {
			top: 2px;
		}
	}

	&.secondary {
		@c: var(--color-secondary);
		.fill {
			background-color: @c;
		}
		.timer {
			background-color: @c;
			background: linear-gradient(90deg, @c 0%, @c 50%, @bg 50%, @bg 100%);
			background-size: 200% 100%;
		}
	}

	&.alert {
		@c: var(--color-alert);
		.fill {
			background-color: @c;
		}
		.timer {
			background-color: @c;
			background: linear-gradient(90deg, @c 0%, @c 50%, @bg 50%, @bg 100%);
			background-size: 200% 100%;
		}
	}

	&.light {
		@c: var(--color-text);
		.fill {
			background-color: @c;
		}
		.timer {
			color: var(--color-text-inverse);
			background-color: @c;
			background: linear-gradient(90deg, @c 0%, @c 50%, @bg 50%, @bg 100%);
			background-size: 200% 100%;
		}
	}

	&.premium {
		@c: var(--color-premium);
		.fill {
			background-color: @c;
		}
		.timer {
			background-color: @c;
			background: linear-gradient(90deg, @c 0%, @c 50%, @bg 50%, @bg 100%);
			background-size: 200% 100%;
		}
	}
}
</style>
