<template>
	<div
		class="textinputwithhighlights input-field"
		:class="{ multiline, disabled }"
		:style="{ '--rows': multiline ? minRows : 1 }"
		ref="root"
		translate="no"
		@keydown.capture="onKeyDownCapture"
		@keydown="onKeyDown"
		@pointermove="onPointerMove"
		@pointerleave="hover(null)"
	></div>
</template>

<script setup lang="ts">
import { hideTooltipPart, showTooltipPart } from "@/directives/tooltip";
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import { placeholderCompletion } from "@/utils/placeholderCompletion";
import { findPlaceholders } from "@/utils/PlaceholderModifiers";
import TriggerUtils from "@/utils/TriggerUtils";
import { closeCompletion, completionStatus } from "@codemirror/autocomplete";
import { history, historyKeymap, insertNewline, standardKeymap } from "@codemirror/commands";
import {
	Annotation,
	Compartment,
	EditorState,
	StateEffect,
	StateField,
	type Extension,
	type Text,
} from "@codemirror/state";
import {
	Decoration,
	EditorView,
	keymap,
	placeholder as placeholderExtension,
	tooltips,
	type DecorationSet,
} from "@codemirror/view";
import {
	computed,
	nextTick,
	onBeforeUnmount,
	onMounted,
	shallowRef,
	useTemplateRef,
	watch,
} from "vue";
import { useI18n } from "vue-i18n";

const props = withDefaults(
	defineProps<{
		multiline?: boolean;
		placeholders?: TwitchatDataTypes.PlaceholderEntry[];
		placeholder?: string;
		minRows?: number | string;
		maxlength?: number | string;
		tabindex?: number | string;
		disabled?: boolean;
		readonly?: boolean;
		autofocus?: boolean;
		/**
		 * ID of the element naming the field, a <label for> only works on native fields
		 */
		labelledby?: string;
	}>(),
	{
		multiline: false,
		placeholders: () => [],
		placeholder: "",
		minRows: 3,
		disabled: false,
		readonly: false,
		autofocus: false,
	},
);
const emit = defineEmits<{
	focus: [];
	blur: [];
	/**
	 * Only when edited by the user, once the model is updated
	 */
	input: [];
}>();
const value = defineModel<string>({ default: "" });

const { t } = useI18n();
const rootRef = useTemplateRef("root");
const viewRef = shallowRef<EditorView | null>(null);

// helps differentiate changes from the model, not the user
const external = Annotation.define<boolean>();
const refreshHighlights = StateEffect.define<null>();
// holds the options that can change after creation
const options = new Compartment();
let completionOpened = false;
// placeholder under the mouse
let hovered: HTMLElement | null = null;

const entriesByTag = computed(
	() => new Map(props.placeholders.map((p) => [p.tag.toUpperCase(), p])),
);

const highlights = StateField.define<DecorationSet>({
	create: (state) => buildHighlights(state.doc),
	update(current, tr) {
		const refresh = tr.docChanged || tr.effects.some((e) => e.is(refreshHighlights));
		return refresh ? buildHighlights(tr.newDoc) : current;
	},
	provide: (field) => EditorView.decorations.from(field),
});

function buildHighlights(doc: Text): DecorationSet {
	const found = findPlaceholders(doc.toString(), (tag) => entriesByTag.value.has(tag));
	return Decoration.set(
		found.map((o) =>
			Decoration.mark({
				class: "cm-placeholderTag",
				attributes: { "data-tag": o.tag },
			}).range(o.start, o.end),
		),
	);
}

function getDescription(entry: TwitchatDataTypes.PlaceholderEntry): string {
	return entry.descKey ? t(entry.descKey, entry.descReplacedValues ?? {}) : "";
}

/**
 * Displays the description of given placeholder as a tooltip
 */
function hover(target: HTMLElement | null, immediately = false): void {
	if (target === hovered) return;
	hovered = target;
	//Set on the root, the tooltip adds an attribute that CodeMirror would see as an edit
	const root = rootRef.value;
	if (!root) return;
	const entry = target && entriesByTag.value.get(target.dataset.tag!);
	if (entry) showTooltipPart(root, target, getDescription(entry));
	else hideTooltipPart(root, immediately);
}

function onPointerMove(event: PointerEvent): void {
	if (event.pointerType == "touch") return;
	const target = event.target as Element;
	hover(target.closest<HTMLElement>(".cm-placeholderTag"));
}

/**
 * CodeMirror only knows "\n", and a single line field can't hold any
 */
function normalize(text: unknown): string {
	return String(text ?? "").replace(/\r\n?|\n/g, props.multiline ? "\n" : " ");
}

function buildOptions(): Extension {
	const attributes: Record<string, string> = {
		"aria-multiline": props.multiline.toString(),
		"aria-disabled": props.disabled.toString(),
		spellcheck: "true",
		autocorrect: "on",
		autocapitalize: "sentences",
	};
	if (props.labelledby) attributes["aria-labelledby"] = props.labelledby;
	if (props.tabindex != undefined) attributes.tabindex = props.tabindex.toString();
	return [
		EditorState.readOnly.of(props.disabled || props.readonly),
		EditorView.editable.of(!props.disabled),
		EditorView.contentAttributes.of(attributes),
		props.placeholder ? placeholderExtension(props.placeholder) : [],
	];
}

function getMaxLength(): number {
	return props.maxlength == undefined ? Infinity : Number(props.maxlength);
}

/**
 * Same as the native maxlength: only limits what the user types
 */
const limitLength = EditorState.transactionFilter.of((tr) => {
	if (!tr.docChanged || tr.annotation(external)) return tr;
	if (!props.multiline && tr.newDoc.lines > 1) return [];
	const max = getMaxLength();
	return tr.newDoc.length > max && tr.newDoc.length > tr.startState.doc.length ? [] : tr;
});

/**
 * Cuts the pasted text to what the field can still hold
 */
function filterPaste(text: string, state: EditorState): string {
	const { from, to } = state.selection.main;
	const availableCharCount = Math.max(0, getMaxLength() - (state.doc.length - (to - from)));
	return normalize(text).slice(0, availableCharCount);
}

function onEnter(view: EditorView): boolean {
	if (props.multiline) return insertNewline(view);
	view.dom.closest("form")?.requestSubmit();
	return true;
}

onMounted(() => {
	const doc = normalize(value.value);
	const view = new EditorView({
		parent: rootRef.value!,
		state: EditorState.create({
			doc,
			selection: { anchor: doc.length },
			extensions: [
				options.of(buildOptions()),
				placeholderCompletion({
					getPlaceholders: () => props.placeholders,
					isKnownTag: (tag) => entriesByTag.value.has(tag.toUpperCase()),
					getCategory: (entry) => TriggerUtils.getPlaceholderCategory(entry),
					getDescription,
					categoryLabel: (category) =>
						t("global.placeholder_selector_categories." + category),
					modifierLabel: (key) => t("placeholder_modifiers." + key),
				}),
				highlights,
				limitLength,
				EditorView.clipboardInputFilter.of(filterPaste),
				history(),
				keymap.of([{ key: "Enter", run: onEnter }, ...historyKeymap, ...standardKeymap]),
				props.multiline ? EditorView.lineWrapping : [],
				// attach tooltips (like auto complete list) to body so no parent css can break their positioning
				tooltips({ parent: document.body }),
				EditorView.updateListener.of((update) => {
					if (update.docChanged || completionStatus(update.state)) hover(null, true);
					if (
						update.docChanged &&
						!update.transactions.some((tr) => tr.annotation(external))
					) {
						value.value = update.state.doc.toString();
						emit("input");
						//The parent may have refused or altered the value
						void nextTick(syncFromModel);
					}
					if (update.focusChanged) {
						if (update.view.hasFocus) {
							window.addEventListener("keydown", onWindowKeyDown, true);
							emit("focus");
						} else {
							window.removeEventListener("keydown", onWindowKeyDown, true);
							emit("blur");
						}
					}
				}),
			],
		}),
	});
	viewRef.value = view;
	if (props.autofocus) view.focus();
});

onBeforeUnmount(() => {
	hover(null, true);
	window.removeEventListener("keydown", onWindowKeyDown, true);
	viewRef.value?.destroy();
	viewRef.value = null;
});

/**
 * Displays the model's value, only replaces what differs so the caret stays in place
 */
function syncFromModel(): void {
	const view = viewRef.value;
	if (!view) return;
	const text = normalize(value.value);
	const current = view.state.doc.toString();
	if (current === text) return;
	const max = Math.min(current.length, text.length);
	let start = 0;
	while (start < max && current[start] === text[start]) start++;
	let end = 0;
	while (end < max - start && current.at(-1 - end) === text.at(-1 - end)) end++;
	view.dispatch({
		changes: {
			from: start,
			to: current.length - end,
			insert: text.slice(start, text.length - end),
		},
		selection: view.hasFocus ? undefined : { anchor: text.length },
		annotations: external.of(true),
	});
}

watch(value, syncFromModel);

watch(
	() => [props.disabled, props.readonly, props.placeholder, props.tabindex, props.labelledby],
	() => viewRef.value?.dispatch({ effects: options.reconfigure(buildOptions()) }),
);

watch(entriesByTag, () => viewRef.value?.dispatch({ effects: refreshHighlights.of(null) }));

/**
 * Catch escape key if an autocomplete list is open to avoid closing parent panel/modal
 */
function onWindowKeyDown(event: KeyboardEvent): void {
	const view = viewRef.value;
	if (event.key != "Escape" || !view) return;
	// close auto complete if opened
	if (!closeCompletion(view)) return;
	event.preventDefault();
	event.stopPropagation();
}

/**
 * Keys used by the list (Enter, arrows...) must not reach the parents, they'd submit the form it's in
 */
function onKeyDownCapture(): void {
	completionOpened = !!viewRef.value && completionStatus(viewRef.value.state) == "active";
}

function onKeyDown(event: KeyboardEvent): void {
	if (completionOpened && event.defaultPrevented) event.stopPropagation();
}

defineExpose({
	focus: () => {
		viewRef.value?.focus();
	},

	/**
	 * Inserts given text at current caret's pos
	 */
	insert: (text: string): void => {
		const view = viewRef.value;
		if (!view) return;
		view.dispatch(view.state.replaceSelection(text), { userEvent: "input" });
		view.focus();
	},

	/**
	 * Tells if the content takes more than a row
	 */
	isWrapping: () => {
		const content = viewRef.value?.contentDOM;
		if (!content?.clientWidth) return false;
		return content.scrollHeight > parseFloat(getComputedStyle(content).lineHeight) * 1.5;
	},
});
</script>

<style scoped lang="less">
.textinputwithhighlights {
	display: flex;
	width: 100%;
	min-width: 0;
	cursor: text;
	//Same as a native field, its content must not affect the layout around
	contain: inline-size;
	contain-intrinsic-inline-size: 12em;

	&.multiline {
		resize: vertical;
		overflow: hidden;
		min-height: 1.9em;
		//Grows with its content up to there, unless resized by the user
		&:not([style*="height"]) {
			max-height: 14em;
		}
	}

	&.disabled {
		cursor: auto;
		opacity: 0.5;
	}

	&:focus-within {
		outline: auto;
	}
}
</style>
