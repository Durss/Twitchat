<template>
	<div
		:class="rootClasses"
		:style="rootStyles"
		@dragenter="onDragEnter"
		@dragleave="onDragLeave"
		@drop.prevent
	>
		<div class="header" ref="headerRef" :class="{ clickable: !noToggle }" @click="toggle()">
			<div class="leftActions" v-if="!isEmptySlot(slots.left_actions)">
				<slot name="left_actions" />
			</div>

			<Icon
				v-for="icon in displayIcons"
				:key="icon"
				:name="icon"
				:theme="iconTheme"
				class="headerIcon"
			/>

			<div
				v-if="editableTitle"
				class="titleSection editable"
				:class="{ singleLine: isSingleLineMode }"
			>
				<ContentEditable
					ref="titleEditRef"
					tag="h2"
					:id="titleId"
					class="titleText"
					:class="{ default: !localTitle }"
					:contenteditable="isEditingTitle"
					:model-value="displayTitle"
					:no-nl="true"
					:no-html="true"
					@click.stop
					@focus="onTitleFocus"
					@blur="onTitleBlur"
					@update:model-value="onTitleInput"
					@mouseover="isEditingTitle = true"
				/>
				<Icon name="edit" class="editIcon" />
				<h3 v-if="subtitle" class="subtitle" :id="subtitleId">{{ subtitle }}</h3>
			</div>

			<div
				v-else-if="title || titleDefault || subtitle"
				ref="titleRef"
				class="titleSection"
				:class="{ singleLine: isSingleLineMode }"
			>
				<h2 class="titleText" :id="titleId">{{ title || titleDefault }}</h2>
				<h3 v-if="subtitle" class="subtitle" :id="subtitleId">{{ subtitle }}</h3>
			</div>

			<div class="titleSection" v-else-if="!isEmptySlot(slots.right_actions)"></div>

			<div v-if="title" ref="titleMeasureRef" class="titleMeasure" aria-hidden="true">
				{{ title || titleDefault }}
			</div>

			<slot v-if="!isEmptySlot(slots.title)" name="title" />

			<div
				v-if="!isEmptySlot(slots.right_actions)"
				ref="rightActionsRef"
				class="rightActions"
				:class="{ hidden: actionsCollapsed }"
			>
				<slot name="right_actions" />
			</div>

			<button
				v-if="actionsCollapsed"
				type="button"
				class="collapseToggle"
				@click.stop="actionsMenuOpen = !actionsMenuOpen"
			>
				<Icon name="settings" />
			</button>

			<!-- With noArrow, the button is only shown on keyboard focus -->
			<button
				v-if="!noToggle"
				type="button"
				class="arrow right"
				:class="{ open: isOpen && !isClosing, noArrow }"
				:aria-expanded="isOpen && !isClosing"
				:aria-controls="contentVisible ? contentId : undefined"
				:aria-labelledby="arrowLabelledBy"
			>
				<Icon name="arrowRight" />
			</button>

			<div
				v-if="!isEmptySlot(slots.right_actions) && actionsMenuOpen"
				class="actionsPopout"
				@click.capture="detectPopoutClose"
			>
				<slot name="right_actions" />
			</div>

			<div v-if="customColor" class="customBg" :style="{ backgroundColor: customColor }" />
		</div>

		<div
			v-if="contentVisible && (!isEmptySlot(slots.default) || !isEmptySlot(slots.content))"
			ref="contentRef"
			class="content"
			:id="contentId"
		>
			<slot v-if="!isEmptySlot(slots.default)" />
			<slot v-if="!isEmptySlot(slots.content)" name="content" />
		</div>

		<PremiumLockLayer v-if="props.premium && premiumLock" />
	</div>
</template>

<script setup lang="ts">
import { gsap } from "gsap/gsap-core";
import {
	computed,
	nextTick,
	onMounted,
	onUnmounted,
	ref,
	useSlots,
	useId,
	useTemplateRef,
	watch,
	type CSSProperties,
} from "vue";
import ContentEditable from "./ContentEditable.vue";
import Icon from "./Icon.vue";
import PremiumLockLayer from "./PremiumLockLayer.vue";
import { useEmptySlot } from "@/composables/useEmptySlot.js";
import { storeAuth as useStoreAuth } from "@/store/auth/storeAuth.js";

const props = withDefaults(
	defineProps<{
		icons?: string[];
		title?: string;
		titleDefault?: string;
		subtitle?: string;
		open?: boolean;
		error?: boolean;
		alert?: boolean;
		primary?: boolean;
		secondary?: boolean;
		premium?: boolean;
		premiumLock?: boolean;
		light?: boolean;
		small?: boolean;
		medium?: boolean;
		disabled?: boolean;
		noBackground?: boolean;
		noArrow?: boolean;
		noToggle?: boolean;
		noTitleColor?: boolean;
		editableTitle?: boolean;
		titleMaxLength?: number;
		customColor?: string;
		autoOpenOnDragover?: boolean;
	}>(),
	{
		icons: () => [],
		open: true,
		titleMaxLength: 100,
		customColor: "",
	},
);

const emit = defineEmits<{
	"update:open": [value: boolean];
	"update:title": [value: string];
}>();

const slots = useSlots();
const { isEmptySlot } = useEmptySlot();
const storeAuth = useStoreAuth();
const headerRef = useTemplateRef("headerRef");
const contentRef = useTemplateRef("contentRef");
const rightActionsRef = useTemplateRef("rightActionsRef");
const titleRef = useTemplateRef("titleRef");
const titleMeasureRef = useTemplateRef("titleMeasureRef");
const titleEditRef = useTemplateRef<InstanceType<typeof ContentEditable>>("titleEditRef");
const titleId = useId();
const subtitleId = useId();
const contentId = useId();

const isOpen = ref(props.noToggle || props.open);
const isClosing = ref(false);
const contentVisible = ref(props.noToggle || props.open);
const localTitle = ref(props.title || "");
const isEditingTitle = ref(false);
const isTitleFocused = ref(false);
const actionsCollapsed = ref(false);
const actionsMenuOpen = ref(false);
const isSingleLineMode = ref(false);

// Drag state
let dragCount = 0;
let dragTimeout: number | undefined;
let resizeObserver: ResizeObserver | null = null;

const hasThemedHeader = computed(
	() =>
		(props.error || props.alert || props.primary || props.secondary || props.premium) &&
		!props.small,
);

const iconTheme = computed(() => {
	if (props.noTitleColor) return "";
	if (hasThemedHeader.value) return "light";
	if (props.small) return "secondary";
	return "";
});

const displayIcons = computed(() => {
	const icons = [...props.icons];
	if (props.error) icons.push("automod");
	return icons;
});

// The arrow button is named after the block title (and subtitle)
const arrowLabelledBy = computed(() => {
	const hasTitle = props.editableTitle || props.title || props.titleDefault;
	const ids = [hasTitle && titleId, props.subtitle && subtitleId].filter(Boolean);
	return ids.length > 0 ? ids.join(" ") : undefined;
});

const displayTitle = computed(() => {
	// While focused, show actual custom title (even if empty) so default isn't edited
	if (isTitleFocused.value) return localTitle.value;
	// Otherwise fallback to default if no custom title is set
	return localTitle.value || props.titleDefault || "";
});

const rootClasses = computed(() => [
	"toggleblock",
	{
		closed: !isOpen.value || isClosing.value,
		error: props.error,
		alert: props.alert,
		primary: props.primary,
		secondary: props.secondary,
		premium: props.premium,
		light: props.light,
		small: props.small,
		medium: props.medium && !props.small,
		noBackground: props.noBackground,
		noTitleColor: props.noTitleColor,
		disabled: props.disabled,
		noToggle: props.noToggle,
		premiumLocked: props.premiumLock && !storeAuth.isPremium,
	},
]);

const rootStyles = computed<CSSProperties>(() => {
	if (!props.customColor) return {};
	return { backgroundColor: `${props.customColor}20` };
});

async function toggle(forcedState?: boolean): Promise<void> {
	if (props.noToggle) return;
	const targetState = forcedState ?? !isOpen.value;
	if (targetState === isOpen.value) return;

	gsap.killTweensOf(contentRef.value);

	if (targetState) {
		// Opening
		isOpen.value = true;
		contentVisible.value = true;
		await nextTick();
		gsap.from(contentRef.value, {
			height: 0,
			paddingTop: 0,
			paddingBottom: 0,
			duration: 0.25,
			ease: "sine.inOut",
			clearProps: "all",
		});
	} else {
		// Closing
		isClosing.value = true;
		gsap.to(contentRef.value, {
			height: 0,
			paddingTop: 0,
			paddingBottom: 0,
			duration: 0.25,
			ease: "sine.inOut",
			clearProps: "all",
			onComplete: () => {
				isOpen.value = false;
				contentVisible.value = false;
				isClosing.value = false;
			},
		});
	}
}

function onTitleFocus(): void {
	isTitleFocused.value = true;
	const el = titleEditRef.value?.$el;
	if (el) {
		const range = document.createRange();
		range.selectNodeContents(el);
		const sel = window.getSelection();
		sel?.removeAllRanges();
		sel?.addRange(range);
	}
}

function onTitleBlur(): void {
	if (!localTitle.value.trim()) {
		localTitle.value = "";
	}
	isTitleFocused.value = false;
	isEditingTitle.value = false;
}

function onTitleInput(value: string | number): void {
	const str = String(value).substring(0, props.titleMaxLength);
	localTitle.value = str;
}

const MIN_TITLE_WIDTH_COLLAPSE = 150; // Width below which actions collapse
const MIN_TITLE_WIDTH_EXPAND = 205; // Width above which actions can expand (hysteresis)

function checkActionsOverflow(): void {
	const actions = rightActionsRef.value;
	const titleSection = titleRef.value || titleEditRef.value?.$el?.parentElement;
	if (!actions) return;

	const buttons = actions.querySelectorAll('button, .button, [role="button"]');
	if (buttons.length < 2) {
		actionsCollapsed.value = false;
		actionsMenuOpen.value = false;
		return;
	}

	// If title section exists, check width with hysteresis to prevent oscillation
	if (titleSection) {
		const titleWidth = titleSection.getBoundingClientRect().width;

		if (actionsCollapsed.value) {
			// Currently collapsed: only expand if we have plenty of space
			if (titleWidth > MIN_TITLE_WIDTH_EXPAND) {
				actionsCollapsed.value = false;
				actionsMenuOpen.value = false;
			}
		} else {
			// Currently expanded: collapse if title is too narrow
			if (titleWidth < MIN_TITLE_WIDTH_COLLAPSE) {
				actionsCollapsed.value = true;
			}
		}
	}
}

function checkTitleOverflow(): void {
	const measureEl = titleMeasureRef.value;
	if (!measureEl) return;

	// Measure element has fixed width and natural wrapping
	// This tells us if the text CONTENT needs more than 2 lines
	const style = getComputedStyle(measureEl);
	const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2 || 20;
	const maxTwoLineHeight = lineHeight * 2.3;

	const needsSingleLine = measureEl.scrollHeight > maxTwoLineHeight;
	isSingleLineMode.value = needsSingleLine;
}

function onDragEnter(): void {
	if (props.autoOpenOnDragover === false) return;
	dragCount++;
	clearTimeout(dragTimeout);
	dragTimeout = window.setTimeout(() => toggle(true), 300);
}

function onDragLeave(): void {
	if (props.autoOpenOnDragover === false) return;
	if (--dragCount < 1) {
		clearTimeout(dragTimeout);
	}
}

function closeActionsMenuOnClickOutside(event: MouseEvent): void {
	if (!actionsMenuOpen.value) return;
	const target = event.target as HTMLElement;
	const popout = headerRef.value?.querySelector(".actionsPopout");
	const toggleBtn = headerRef.value?.querySelector(".collapseToggle");
	if (!popout?.contains(target) && !toggleBtn?.contains(target)) {
		actionsMenuOpen.value = false;
	}
}

function detectPopoutClose(e: MouseEvent): void {
	if ((e.target as HTMLElement).dataset.closePopout !== undefined) {
		// Give time to actual button click to be processed before closing
		// As we're listening on capture phase, the button click will happen after this
		setTimeout(() => {
			actionsMenuOpen.value = false;
		}, 20);
	}
}

watch(
	() => props.open,
	(newVal) => toggle(newVal),
);

watch(
	() => props.noToggle,
	(newVal) => {
		if (!newVal) return;
		// Force the block open as it can't be opened manually anymore
		gsap.killTweensOf(contentRef.value);
		isClosing.value = false;
		isOpen.value = true;
		contentVisible.value = true;
	},
);

watch(isOpen, (newVal) => emit("update:open", newVal));

watch(localTitle, (newVal) => {
	emit("update:title", newVal.trim());
	// Re-check title overflow when title changes
	nextTick(() => checkTitleOverflow());
});

watch(
	() => props.title,
	(newVal) => {
		if (newVal !== undefined) localTitle.value = newVal;
	},
);

onMounted(() => {
	// Observer for both title overflow and actions collapse
	resizeObserver = new ResizeObserver(() => {
		checkTitleOverflow();
		checkActionsOverflow();
	});

	// Observe header for size changes
	if (headerRef.value) resizeObserver.observe(headerRef.value);

	// Observe title section if it exists
	const titleSection = titleRef.value || titleEditRef.value?.$el?.parentElement;
	if (titleSection) resizeObserver.observe(titleSection);

	// Initial checks
	nextTick(() => {
		setTimeout(() => {
			checkTitleOverflow();
			checkActionsOverflow();
		}, 100);
	});

	document.addEventListener("click", closeActionsMenuOnClickOutside);
});

onUnmounted(() => {
	resizeObserver?.disconnect();
	clearTimeout(dragTimeout);
	document.removeEventListener("click", closeActionsMenuOnClickOutside);
});
</script>

<style scoped lang="less">
.toggleblock {
	position: relative;
	border-radius: var(--border-radius);
	background-color: var(--background-color-fadest);

	// Header
	.header {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.5em;
		padding: 0;
		padding-left: 0.5em;
		overflow: hidden;
		border-radius: var(--border-radius) var(--border-radius) 0 0;
		border-bottom: 2px solid var(--color-dark-fader);
		background-color: var(--toggle-block-header-background);
		color: var(--color-text);
		transition: background-color 0.25s;

		&.clickable {
			cursor: pointer;
		}

		&.clickable:hover {
			background-color: var(--toggle-block-header-background-hover);
		}
	}

	// Arrow button
	.arrow {
		flex-shrink: 0;
		width: 1.5em;
		align-self: stretch;
		color: inherit;
		.icon {
			width: 0.5em;
			transition: transform 0.25s;
		}
		&.open .icon {
			transform: rotate(90deg);
		}
		&.noArrow:not(:focus-visible) {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
		&:focus-visible {
			outline-offset: -0.125em;
		}
		&.right {
			margin-left: -0.5em;
			display: flex;
			align-items: center;
			justify-content: center;
		}
	}

	// Header icons
	.headerIcon {
		flex-shrink: 0;
		height: 1em;
		max-width: 1.5em;
		object-fit: fill;
	}

	:deep(.icon) {
		height: 1em;
	}

	// Hidden element for measuring title at reference width
	.titleMeasure {
		position: absolute;
		visibility: hidden;
		pointer-events: none;
		width: 300px; // Fixed reference width for measurement
		word-break: break-word;
		white-space: normal;
		font-size: 1.1em;
	}

	// Title section
	.titleSection {
		flex: 1 1 auto;
		display: flex;
		flex-direction: column;
		gap: 0;
		margin: 0.25em 0;
		font-size: 1.2em;
		min-width: 100px;
		text-align: center;

		.titleText {
			word-break: break-word;
		}

		.subtitle {
			font-size: 0.8em;
			font-weight: normal;
			font-style: italic;
		}

		// When title would exceed 2 lines, switch to single-line scrollable
		&.singleLine .titleText {
			white-space: nowrap;
			overflow-x: auto;
			overflow-y: hidden;

			&::-webkit-scrollbar {
				height: 4px;
			}
			&::-webkit-scrollbar-track {
				background-color: transparent;
			}
			&::-webkit-scrollbar-thumb {
				border-radius: 20px;
				background-color: var(--color-dark-extralight);
			}
		}

		// Editable title styles
		&.editable {
			flex-direction: row;
			flex-wrap: wrap;
			align-items: center;
			justify-content: center;

			.titleText {
				cursor: text;
				min-width: 50px;
				width: fit-content;
				font-weight: bold;
				padding: 0.25em 0.5em;
				padding-right: 1.25em;
				border-radius: var(--border-radius);
				line-height: 1.1em;

				&:hover,
				&:focus {
					.bevel();
					background-color: var(--color-text-inverse-fader);
				}

				&.default {
					opacity: 0.8;
					font-style: italic;
					font-weight: normal;
				}
			}

			.editIcon {
				height: 0.7em;
				margin-left: -0.75em;
				pointer-events: none;
				flex-shrink: 0;
			}

			.subtitle {
				flex: 1 1 100%;
			}
		}
	}

	// Right actions
	.rightActions {
		display: flex;
		align-items: center;
		align-self: stretch;
		flex-shrink: 0;

		&.hidden {
			display: none;
		}

		:deep(.button) {
			border-radius: 0 !important;
			align-self: stretch;
			flex-shrink: 0;
		}
	}

	// Left actions
	.leftActions {
		display: flex;
		align-items: center;
		align-self: stretch;
		flex-shrink: 0;
		gap: 0.25em;

		:deep(.button) {
			border-radius: 0 !important;
			align-self: stretch;
			flex-shrink: 0;
		}
	}

	// Collapse toggle button
	.collapseToggle {
		flex-shrink: 0;
		padding: 0 0.5em;
		align-self: stretch;
		display: flex;
		align-items: center;
		color: inherit;

		&:hover {
			background-color: var(--color-dark-fadest);
		}

		.icon {
			height: 1em;
		}
	}

	// Actions popout
	.actionsPopout {
		position: absolute;
		right: 0;
		top: 0;
		bottom: 0;
		z-index: 10;
		display: flex;
		background-color: var(--background-color-secondary);
		border-radius: var(--border-radius);
		box-shadow: -5px 0px 5px rgba(0, 0, 0, 0.5);

		:deep(button),
		:deep(.button) {
			justify-content: center;
			border-radius: 0;
		}
	}

	// Custom background overlay
	.customBg {
		position: absolute;
		inset: 0;
		opacity: 0.3;
		z-index: 0;
		pointer-events: none;
	}

	.header > *:not(.customBg) {
		z-index: 1;
	}

	// Content
	.content {
		padding: 0.5em;
		overflow: hidden;
		color: var(--color-text);
	}

	// Closed state
	&.closed .header {
		border-bottom: none;
		border-radius: var(--border-radius);
	}

	// ===== Themes =====
	&.error,
	&.alert {
		background-color: var(--color-alert-fadest);
		.header {
			color: var(--color-light);
			background-color: var(--color-alert);
			&.clickable:hover {
				background-color: var(--color-alert-light);
			}
		}
		.collapseToggle:hover {
			background-color: var(--color-alert);
		}
	}

	&.primary {
		background-color: var(--color-primary-fadest);
		.header {
			color: var(--color-light);
			background-color: var(--color-primary);
			&.clickable:hover {
				background-color: var(--color-primary-light);
			}
		}
		.collapseToggle:hover {
			background-color: var(--color-primary);
		}
	}

	&.secondary {
		background-color: var(--grayout-fadest);
		.header {
			color: var(--color-light);
			background-color: var(--color-secondary);
			&.clickable:hover {
				background-color: var(--color-secondary-light);
			}
		}
		.collapseToggle:hover {
			background-color: var(--color-secondary);
		}
	}

	&.premium {
		background-color: var(--color-premium-fadest);
		.header {
			color: var(--color-light);
			background-color: var(--color-premium);
			&.clickable:hover {
				background-color: var(--color-premium-light);
			}
		}
		.collapseToggle:hover {
			background-color: var(--color-premium);
		}
	}

	&.premiumLocked {
		overflow: hidden;
		background-color: var(--color-premium-fadest);
		.header {
			background-color: transparent;
			opacity: 0.5;
		}
	}

	&.light {
		background-color: var(--grayout-fadest);
		.header {
			color: var(--color-dark);
			background-color: var(--color-light);
			&.clickable:hover {
				background-color: var(--color-light-dark);
			}
		}
		.collapseToggle:hover {
			background-color: var(--color-text);
		}
	}

	// ===== Sizes =====
	&.medium > .header {
		// font-size: 0.8em;
		gap: 0.5em;
		& > .icon {
			width: 1em;
		}
		h2 {
			font-weight: inherit;
			font-size: 1rem;
			text-align: left;
		}
	}

	&.small {
		background-color: transparent;
		border-left: 2px solid var(--color-secondary-fader);

		.header {
			padding: 0;
			font-size: 0.7em;
			background-color: transparent;
			border-bottom: none;
			border-radius: var(--border-radius);
			color: var(--color-secondary);
			padding-left: 0.5em;

			&.clickable:hover {
				background-color: var(--color-dark-fadest);
			}
		}

		.titleSection {
			text-align: left;
			align-items: flex-start;
			line-height: 1.25em;
			text-shadow: var(--text-shadow-contrast);
		}

		.arrow {
			background-color: transparent;
		}

		.content {
			padding: 0.5em;
		}

		// Small + theme = colored text only
		&.primary .header {
			color: var(--color-primary);
			background-color: transparent;
			&.clickable:hover {
				background-color: var(--color-dark-fadest);
			}
		}
		&.premium .header {
			color: var(--color-premium);
			background-color: transparent;
			&.clickable:hover {
				background-color: var(--color-dark-fadest);
			}
		}
		&.error .header,
		&.alert .header {
			color: var(--color-alert);
			background-color: transparent;
			&.clickable:hover {
				background-color: var(--color-dark-fadest);
			}
		}
		&.noTitleColor {
			border-color: var(--color-text-fader);
			.header {
				color: var(--color-text);
			}
		}
	}

	&.noBackground {
		background-color: transparent;
	}

	&:not(.small) {
		.emboss();
	}

	&.disabled {
		& > .header {
			opacity: 0.5;
			background-color: var(--toggle-block-header-background);
			@c1: var(--background-color-fadest);
			@c2: var(--background-color-transparent);
			background-image: repeating-linear-gradient(-45deg, @c1, @c1 20px, @c2 20px, @c2 40px);
		}
	}
}
</style>
