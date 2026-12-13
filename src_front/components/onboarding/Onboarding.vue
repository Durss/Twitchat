<template>
	<div class="onboarding modal noBlur">
		<div class="dimmer" ref="dimmer"></div>
		<div class="holder" ref="holder">
			<div class="header">
				<Icon name="twitchat" class="logo" />
				<h1 class="title">{{ t("onboarding.title") }}</h1>
			</div>

			<div class="content">
				<p class="description">{{ t("onboarding.description") }}</p>

				<div class="layouts" role="radiogroup" :aria-label="t('onboarding.description')">
					<button
						v-for="layout in layouts"
						:key="layout"
						type="button"
						role="radio"
						:aria-checked="selected == layout"
						:class="{ layout: true, selected: selected == layout }"
						@click="selected = layout"
						@dblclick="confirm()"
					>
						<div :class="['preview', layout]" aria-hidden="true">
							<div
								class="col"
								v-for="(col, colIndex) in previews[layout]"
								:key="colIndex"
							>
								<div
									v-for="(line, lineIndex) in col"
									:key="lineIndex"
									:class="[
										'line',
										line.type,
										line.type == 'event' ? line.eventStyle : '',
									]"
									:style="{ width: line.width + '%' }"
								></div>
							</div>
						</div>
						<strong class="name">{{ t("onboarding." + layout + "_title") }}</strong>
						<span class="info">{{ t("onboarding." + layout + "_description") }}</span>
						<span class="recommended" v-if="recommended == layout">{{
							t("onboarding.recommended")
						}}</span>
					</button>
				</div>

				<p class="changeInfo">{{ t("onboarding.change_info") }}</p>
			</div>

			<TTButton class="startBt" primary big @click="confirm()" :disabled="closing">{{
				t("onboarding.start")
			}}</TTButton>
		</div>
	</div>
</template>

<script setup lang="ts">
import DataStore from "@/store/DataStore";
import { storeParams as useStoreParams } from "@/store/params/storeParams";
import { gsap } from "gsap/gsap-core";
import { onMounted, ref, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import TTButton from "../TTButton.vue";

type Layout = "single" | "double";
type EventStyle = "primary" | "secondary" | "alert";
type PreviewLine =
	| { type: "message"; width: number }
	| { type: "event"; eventStyle: EventStyle; width: number };

/**
 * Below this window width, two columns are too narrow to be comfortable
 * (ex: Twitchat used as an OBS dock)
 */
const SINGLE_COLUMN_MAX_WIDTH = 800;

const emit = defineEmits<{
	complete: [];
}>();

const { t } = useI18n();
const storeParams = useStoreParams();

const dimmer = useTemplateRef("dimmer");
const holder = useTemplateRef("holder");

const layouts: Layout[] = ["single", "double"];
const recommended: Layout = window.innerWidth < SINGLE_COLUMN_MAX_WIDTH ? "single" : "double";
const selected = ref<Layout>(recommended);
const closing = ref(false);

const message = (width: number): PreviewLine => ({ type: "message", width });
const event = (width: number, eventStyle: EventStyle): PreviewLine => ({
	type: "event",
	eventStyle,
	width,
});
const previews: Record<Layout, PreviewLine[][]> = {
	single: [
		[
			message(70),
			message(45),
			event(100, "secondary"),
			message(85),
			message(55),
			event(100, "alert"),
			message(65),
			message(40),
		],
	],
	double: [
		[
			message(70),
			message(45),
			message(85),
			message(55),
			message(90),
			message(65),
			message(40),
			message(75),
			message(40),
		],
		[
			event(100, "secondary"),
			event(100, "primary"),
			event(100, "secondary"),
			event(100, "secondary"),
			event(100, "alert"),
		],
	],
};

onMounted(() => {
	gsap.set(holder.value!, { opacity: 1 });
	gsap.from(dimmer.value!, { duration: 0.25, opacity: 0 });
	gsap.from(holder.value!, {
		duration: 0.35,
		marginTop: 100,
		opacity: 0,
		ease: "back.out",
	});
});

/**
 * Applies selected layout
 */
function confirm(): void {
	if (closing.value) return;
	closing.value = true;

	if (selected.value == "single") {
		storeParams.setSingleChatColumn();
	}
	//"double" is the default layout, nothing to change
	DataStore.remove(DataStore.ONBOARDING_PENDING);

	gsap.killTweensOf([holder.value, dimmer.value]);
	gsap.to(dimmer.value!, { duration: 0.35, opacity: 0, ease: "sine.in" });
	gsap.to(holder.value!, {
		duration: 0.25,
		marginTop: -100,
		opacity: 0,
		ease: "back.in",
		onComplete: () => {
			emit("complete");
		},
	});
}
</script>

<style scoped lang="less">
.onboarding {
	& > .dimmer {
		background-color: var(--background-color-primary);
	}

	& > .holder {
		max-width: ~"min(calc(100vw - 1em), 700px)";
		align-items: center;

		& > .header {
			gap: 0.5em;
			display: flex;
			flex-direction: column;
			align-items: center;
			.logo {
				height: 3em;
				width: 3em;
			}
			.title {
				font-size: 1.5em;
				text-align: center;
			}
		}

		& > .content {
			gap: 1em;
			display: flex;
			flex-direction: column;
			align-items: center;
			width: 100%;
		}
	}

	.description,
	.changeInfo {
		text-align: center;
		line-height: 1.2em;
	}

	.changeInfo {
		font-size: 0.8em;
		font-style: italic;
		opacity: 0.8;
	}

	.layouts {
		gap: 1em;
		width: 100%;
		display: flex;
		flex-wrap: wrap;
		flex-direction: row;
		justify-content: center;
	}

	.layout {
		gap: 0.5em;
		flex: 1 1 200px;
		max-width: 300px;
		padding: 1em;
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		color: var(--color-text);
		cursor: pointer;
		border-radius: var(--border-radius);
		border: 2px solid transparent;
		background-color: var(--background-color-fadest);
		transition:
			border-color 0.2s,
			background-color 0.2s;

		&:hover {
			background-color: var(--background-color-fader);
		}

		&:focus-visible {
			outline: 2px solid var(--color-text);
			outline-offset: 2px;
		}

		&.selected {
			border-color: var(--color-primary);
			background-color: var(--color-primary-fadest);
		}

		.name {
			font-size: 1.2em;
		}

		.info {
			font-size: 0.8em;
			line-height: 1.2em;
		}

		.recommended {
			font-size: 0.7em;
			padding: 0.2em 0.5em;
			border-radius: var(--border-radius);
			color: var(--color-text-light);
			background-color: var(--color-primary);
		}
	}

	.preview {
		gap: 0.3em;
		width: 100%;
		height: 7em;
		display: flex;
		flex-direction: row;
		padding: 0.3em;
		border-radius: var(--border-radius);
		background-color: var(--background-color-primary);

		.col {
			gap: 0.3em;
			flex: 1;
			display: flex;
			flex-direction: column;
			overflow: hidden;
			padding: 0.3em;
			border-radius: calc(var(--border-radius) / 2);
			background-color: var(--background-color-fadest);
		}

		&.double .col:first-child {
			flex-grow: 1.5;
		}

		.line {
			flex-shrink: 0;
			height: 0.4em;
			border-radius: 0.2em;
			background-color: var(--color-text-fader);
			&.event {
				height: 0.9em;
				background-color: var(--color-secondary);

				&.primary {
					background-color: var(--color-primary);
				}

				&.alert {
					background-color: var(--color-alert);
				}
			}
		}
	}
}
</style>
