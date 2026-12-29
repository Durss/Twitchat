<template>
	<div class="triggeractioncommandargumentparams" ref="root" v-if="capture">
		<div class="head">
			<Icon name="placeholder" class="icon" />
			<div>
				<div class="title">
					<span class="label">{{ t("triggers.slash_cmd.param_cmd_params") }}</span>
					<TabMenu
						class="modeSelector"
						small
						:modelValue="capture.mode"
						:values="modes"
						:labels="[
							t('triggers.slash_cmd.param_cmd_params_mode_pattern'),
							t('triggers.slash_cmd.param_cmd_params_mode_regex'),
						]"
						@update:modelValue="setMode($event)"
					/>
				</div>
				<div class="description">
					{{ t("triggers.slash_cmd.param_cmd_params_desc") }}
				</div>
			</div>
		</div>

		<div class="form">
			<template v-if="capture.mode == 'pattern'">
				<div class="field">
					<div class="patternField input-field" translate="no" @click="focusPattern()">
						<span class="cmdPrefix" v-if="commandPrefix">{{ commandPrefix }}</span>
						<ContentEditable
							tag="div"
							class="patternInput"
							ref="patternInput"
							v-model="patternValue"
							:no-nl="true"
							:no-html="true"
							:max-length="500"
							placeholder="..."
							spellcheck="false"
							@keyup="onPatternCursor()"
							@click.stop="onPatternCursor()"
							@focus="onPatternCursor()"
						/>
					</div>
				</div>

				<draggable
					class="rows"
					v-if="rows.length > 0"
					v-model="rows"
					direction="vertical"
					item-key="index"
					:animation="250"
					@start="draft = null"
				>
					<template
						#item="{ element: row, index }: { element: PlaceholderRow; index: number }"
					>
						<div class="row">
							<Icon
								v-if="rows.length > 1"
								name="dragZone"
								class="orderBt"
								data-noselect
								v-tooltip="t('triggers.reorder_tt')"
							/>
							<PlaceholderField
								class="name input-field"
								:class="{
									error: draft?.index === index && draft.value !== row.tag,
								}"
								translate="no"
								:data-row="index"
								:maxLength="maxTagLength"
								:modelValue="draft?.index === index ? draft.value : row.tag"
								@update:modelValue="onRename($event, index)"
								@blur="draft = null"
							/>
							<select
								:value="row.greedy ? 'greedy' : 'word'"
								:aria-label="t('triggers.slash_cmd.param_cmd_params_type')"
								@change="onChangeType($event, index)"
							>
								<option value="word">
									{{ t("triggers.slash_cmd.param_cmd_params_type_word") }}
								</option>
								<option value="greedy">
									{{
										t(
											"triggers.slash_cmd.param_cmd_params" +
												(row.isLast ? "_type_rest" : "_type_words"),
										)
									}}
								</option>
							</select>
							<TTButton
								small
								alert
								icon="trash"
								:aria-label="t('triggers.slash_cmd.param_cmd_params_delete')"
								v-tooltip="t('triggers.slash_cmd.param_cmd_params_delete')"
								@click="removePlaceholder(index)"
							/>
						</div>
					</template>
				</draggable>

				<TTButton class="addBt" small icon="add" @click="insertPlaceholder()">{{
					t("triggers.slash_cmd.param_cmd_params_add")
				}}</TTButton>
			</template>

			<template v-else>
				<div class="regexField">
					<TTButton
						secondary
						icon="test"
						:aria-label="t('triggers.slash_cmd.param_cmd_params_regex_presets')"
						v-tooltip="t('triggers.slash_cmd.param_cmd_params_regex_presets')"
						@click="openPresets($event)"
					/>
					<input
						type="text"
						class="regexInput input-field"
						translate="no"
						v-model="capture.regex"
						v-tooltip="t('triggers.slash_cmd.param_cmd_params_regex_tt')"
						:maxlength="maxRegexLength"
						spellcheck="false"
						autocomplete="off"
						placeholder="(?<DURATION>[0-9]+) (?<TEXT>.+)"
						@input="onRegexEdit()"
					/>
				</div>
			</template>

			<div class="card-item alert errors" v-if="errorList.length > 0">
				<i18n-t
					scope="global"
					tag="div"
					:keypath="`triggers.slash_cmd.param_cmd_params_error_${error}`"
					v-for="error in errorList"
					:key="error"
				>
					<template #EXAMPLE
						><mark>{{
							t(`triggers.slash_cmd.param_cmd_params_error_${error}_example`)
						}}</mark></template
					>
				</i18n-t>
			</div>

			<div class="card-item secondary" v-else-if="missingPlaceholder">
				{{ t("triggers.slash_cmd.param_cmd_params_no_placeholder") }}
			</div>

			<ToggleBlock
				v-else-if="tagList.length > 0"
				small
				:icons="['test']"
				:title="t('triggers.slash_cmd.param_cmd_params_test')"
				:open="false"
			>
				<div class="test">
					<label class="field">
						<span class="example input-field dark" translate="no">
							<span class="command" v-if="commandPrefix"
								>{{ commandPrefix }}&nbsp;</span
							>
							<input type="text" v-model="testMessage" />
						</span>
					</label>
					<div class="values" translate="no">
						<template v-for="tag in tagList" :key="tag">
							<mark
								@click="copy($event, tag)"
								v-click2Select
								v-tooltip="t('triggers.slash_cmd.param_cmd_params_test_copy')"
								>{{ "{" }}{{ tag }}{{ "}" }}</mark
							>
							<Icon name="right" class="arrow" />
							<span class="quote" v-if="testResult.values[tag]">{{
								testResult.values[tag]
							}}</span>
							<span class="empty" v-else>{{
								t("triggers.slash_cmd.param_cmd_params_test_empty")
							}}</span>
						</template>
					</div>
					<div class="failure" v-if="testFailure">
						<Icon name="alert" />
						<i18n-t scope="global" tag="span" :keypath="testFailure.key">
							<template #TAG
								><strong translate="no">{{ testFailure.tag }}</strong></template
							>
						</i18n-t>
					</div>
				</div>
			</ToggleBlock>
		</div>
	</div>
</template>

<script setup lang="ts">
import ContentEditable from "@/components/ContentEditable.vue";
import Icon from "@/components/Icon.vue";
import PlaceholderField from "@/components/PlaceholderField.vue";
import TabMenu from "@/components/TabMenu.vue";
import ToggleBlock from "@/components/ToggleBlock.vue";
import TTButton from "@/components/TTButton.vue";
import { useConfirm } from "@/composables/useConfirm";
import type {
	TriggerChatCommandCaptureData,
	TriggerChatCommandParam,
	TriggerData,
} from "@/types/TriggerActionDataTypes";
import { TriggerTypes } from "@/types/TriggerTypes";
import ChatCommandCaptureUtils, {
	type CaptureMatchResult,
	type CapturePatternToken,
	type CaptureValidationError,
} from "@/utils/triggers/ChatCommandCaptureUtils";
import { storeCommon as useStoreCommon } from "@/store/common/storeCommon";
import Utils from "@/utils/Utils";
import ContextMenu from "@imengyu/vue3-context-menu";
import { gsap } from "gsap";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import draggable from "vuedraggable";

interface PlaceholderRow {
	index: number;
	tag: string;
	greedy: boolean;
	isLast: boolean;
}

const { t } = useI18n();
const storeCommon = useStoreCommon();
const { confirm } = useConfirm();
const props = defineProps<{
	triggerData: TriggerData;
}>();

//Base key of all the labels of this component
// Class name for CSS Highlight API to highlight placeholders on content editable
const HIGHLIGHT_NAME = "twitchat-cmd-param-token";

const modes: TriggerChatCommandCaptureData["mode"][] = ["pattern", "regex"];
const maxTagLength = 30;
const maxRegexLength = ChatCommandCaptureUtils.MAX_REGEX_LENGTH;
//Placeholder names avoid the ones natively provided by triggers (MESSAGE, USER, TARGET...)
const presets: { labelKey: string; regex: string; sample: (text: string) => string }[] = [
	{
		labelKey: "triggers.slash_cmd.param_cmd_params_preset_number_text",
		regex: "(?<NUMBER>[0-9]+)\\s+(?<TEXT>.+)",
		sample: (text) => "42 " + text,
	},
	{
		labelKey: "triggers.slash_cmd.param_cmd_params_preset_word_text",
		regex: "(?<WORD>\\S+)\\s+(?<TEXT>.+)",
		sample: (text) => text,
	},
	{
		labelKey: "triggers.slash_cmd.param_cmd_params_preset_user_text",
		regex: "@?(?<NAME>[a-zA-Z0-9_]{3,25})\\s+(?<TEXT>.+)",
		sample: (text) => "@Durss " + text,
	},
	{
		labelKey: "triggers.slash_cmd.param_cmd_params_preset_quotes",
		regex: '"(?<QUOTE>[^"]+)"',
		sample: (text) => '"' + text + '"',
	},
	{
		labelKey: "triggers.slash_cmd.param_cmd_params_preset_chars",
		regex: "(?<START>.{1,10})",
		sample: (text) => text,
	},
];

const customTestMessage = ref<string | null>(null);
//Name being typed, may temporarily be invalid (empty or already used)
const draft = ref<{ index: number; value: string } | null>(null);
const lastCaretIndex = ref(-1);
const rootRef = useTemplateRef("root");
const patternInputRef = useTemplateRef("patternInput");

if (!props.triggerData.chatCommandCapture) {
	props.triggerData.chatCommandCapture = {
		mode: "pattern",
		pattern: "",
		regex: "",
		regexEdited: false,
	};
}

const capture = computed(() => props.triggerData.chatCommandCapture);

const commandPrefix = computed(() =>
	props.triggerData.type === TriggerTypes.ANY_MESSAGE
		? ""
		: (props.triggerData.chatCommand || "").trim(),
);

const patternValue = computed<string>({
	get: () => capture.value?.pattern ?? "",
	set: (value) => {
		if (!capture.value || capture.value.pattern === value) return;
		capture.value.pattern = value;
		//Keep regex in sync with the pattern as long as it wasn't hand-edited
		if (!capture.value.regexEdited) capture.value.regex = compileToRegex(value);
	},
});

const rows = computed<PlaceholderRow[]>({
	get: () => {
		const tokens = ChatCommandCaptureUtils.parsePattern(patternValue.value.trim());
		const list: PlaceholderRow[] = [];
		tokens.forEach((token, index) => {
			if (token.type != "tag") return;
			list.push({
				index: list.length,
				tag: token.tag,
				greedy: token.greedy,
				isLast: index == tokens.length - 1,
			});
		});
		return list;
	},

	//Called when sorting rows.
	//Only placeholders are moved, the fixed text between them stays in place
	set: (sortedRows) => {
		let index = 0;
		const tokens = ChatCommandCaptureUtils.parsePattern(patternValue.value).map((token) => {
			const row = token.type == "tag" ? sortedRows[index++] : undefined;
			return row ? { type: "tag" as const, tag: row.tag, greedy: row.greedy } : token;
		});
		patternValue.value = ChatCommandCaptureUtils.stringifyPattern(tokens);
		lastCaretIndex.value = -1;
	},
});

const tagList = computed<string[]>(() =>
	capture.value ? ChatCommandCaptureUtils.getTags(capture.value) : [],
);

const errorList = computed<CaptureValidationError[]>(() =>
	capture.value ? ChatCommandCaptureUtils.validate(capture.value) : [],
);

const missingPlaceholder = computed(
	() =>
		capture.value?.mode == "pattern" &&
		patternValue.value.trim().length > 0 &&
		tagList.value.length == 0,
);

/**
 * Message matching the current format
 */
const sampleMessage = computed<string>(() => {
	const text = t("triggers.slash_cmd.param_cmd_params_sample_text");
	if (capture.value?.mode == "regex" && capture.value.regexEdited) {
		const preset = presets.find((v) => v.regex == capture.value?.regex);
		return preset ? preset.sample(text) : "42 " + text;
	}
	const words = t("triggers.slash_cmd.param_cmd_params_sample_words").split(",");
	let wordIndex = 0;
	return ChatCommandCaptureUtils.parsePattern(patternValue.value.trim())
		.map((token) => {
			if (token.type == "literal") return token.value;
			return token.greedy ? text : words[wordIndex++ % words.length];
		})
		.join("");
});

const testMessage = computed<string>({
	get: () => customTestMessage.value ?? sampleMessage.value,
	set: (value) => (customTestMessage.value = value),
});

const testResult = computed<CaptureMatchResult>(() =>
	capture.value
		? ChatCommandCaptureUtils.match(capture.value, testMessage.value)
		: { values: {} },
);

/**
 * Explains why the test message doesn't fill all the placeholders
 */
const testFailure = computed<{ key: string; tag: string } | null>(() => {
	const missingTag = tagList.value.find((tag) => !testResult.value.values[tag]);
	if (!missingTag) return null;
	const tag = "{" + missingTag + "}";
	if (capture.value?.mode == "regex") {
		//Some groups may be optional, it's only a failure if nothing is extracted
		const hasValue = tagList.value.some((v) => testResult.value.values[v]);
		return hasValue
			? null
			: { key: "triggers.slash_cmd.param_cmd_params_test_regex_mismatch", tag };
	}
	//Without fixed text to respect, a message can only fail by being too short
	const hasText = ChatCommandCaptureUtils.parsePattern(patternValue.value).some(
		(token) => token.type == "literal" && token.value.trim().length > 0,
	);
	return {
		key:
			"triggers.slash_cmd.param_cmd_params" +
			(hasText ? "_test_mismatch" : "_test_too_short"),
		tag,
	};
});

function compileToRegex(pattern: string): string {
	return pattern.trim().length > 0 ? ChatCommandCaptureUtils.compilePattern(pattern).strict : "";
}

function setMode(mode?: TriggerChatCommandCaptureData["mode"]): void {
	if (!capture.value || !mode || capture.value.mode == mode) return;
	draft.value = null;
	customTestMessage.value = null;
	lastCaretIndex.value = -1;
	capture.value.mode = mode;
	if (capture.value.mode == "regex" && !capture.value.regexEdited) {
		capture.value.regex = compileToRegex(capture.value.pattern);
	}
}

/**
 * Inserts a placeholder where the user left the caret, or at the end of the
 * format, then lets the user name it
 */
async function insertPlaceholder(): Promise<void> {
	const pattern = patternValue.value;
	let index = pattern.length;
	if (lastCaretIndex.value > -1 && lastCaretIndex.value <= pattern.length) {
		index = lastCaretIndex.value;
	}
	//Don't split a placeholder if the caret is inside it
	for (const match of pattern.matchAll(/\{[a-z0-9_]+(?:\.\.\.)?\}/gi)) {
		const end = match.index + match[0].length;
		if (index > match.index && index < end) index = end;
	}
	const before = pattern.substring(0, index);
	const after = pattern.substring(index);

	let tag = "VALUE";
	for (let i = 2; tagList.value.includes(tag); i++) tag = "VALUE" + i;
	let insert = "{" + tag + "}";
	if (before.length > 0 && !/\s$/.test(before)) insert = " " + insert;
	if (after.length > 0 && !/^\s/.test(after)) insert += " ";

	const rowIndex = ChatCommandCaptureUtils.parsePattern(before).filter(
		(token) => token.type == "tag",
	).length;
	patternValue.value = before + insert + after;
	lastCaretIndex.value = -1;

	await nextTick();
	const input = rootRef.value?.querySelector<HTMLElement>(
		`[data-row="${rowIndex}"] [contenteditable]`,
	);
	if (!input) return;
	input.focus();
	window.getSelection()?.selectAllChildren(input);
}

/**
 * Updates the format after altering the placeholder of the given row
 * @param edit	return false to remove the placeholder
 */
function editPlaceholder(
	rowIndex: number,
	edit: (token: Extract<CapturePatternToken, { type: "tag" }>) => boolean,
): void {
	let index = 0;
	const tokens = ChatCommandCaptureUtils.parsePattern(patternValue.value).filter(
		(token) => token.type != "tag" || index++ != rowIndex || edit(token),
	);
	patternValue.value = ChatCommandCaptureUtils.stringifyPattern(tokens)
		.replace(/\s+/g, " ")
		.trim();
	//Memorized position is not relevant anymore
	lastCaretIndex.value = -1;
}

function removePlaceholder(rowIndex: number): void {
	draft.value = null;
	editPlaceholder(rowIndex, () => false);
}

function onChangeType(event: Event, rowIndex: number): void {
	const greedy = (event.target as HTMLSelectElement).value == "greedy";
	editPlaceholder(rowIndex, (token) => {
		token.greedy = greedy;
		return true;
	});
}

function onRename(tag: string, rowIndex: number): void {
	draft.value = { index: rowIndex, value: tag };

	const prevTag = rows.value[rowIndex]?.tag;
	//Keep the previous name until the new one is usable
	if (!prevTag || tag.length == 0 || rows.value.some((row) => row.tag == tag)) return;
	//Rename the related param so it keeps its type
	const param = props.triggerData.chatCommandParams?.find((p) => p.tag.toUpperCase() == prevTag);
	if (param) param.tag = tag;
	editPlaceholder(rowIndex, (token) => {
		token.tag = tag;
		return true;
	});
}

function onRegexEdit(): void {
	if (!capture.value) return;
	//Erasing the regex re-enables auto-generation from the simple mode pattern
	capture.value.regexEdited = capture.value.regex.trim().length > 0;
}

/**
 * Opens the list of regex examples below the button
 */
function openPresets(event: MouseEvent): void {
	const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
	ContextMenu.showContextMenu({
		theme: "mac " + storeCommon.theme,
		x: bounds.left,
		y: bounds.bottom,
		items: presets.map((preset) => ({
			label: t(preset.labelKey),
			onClick: () => applyPreset(preset.regex),
		})),
		closeWhenScroll: false,
	});
}

function applyPreset(regex: string): void {
	if (!capture.value) return;
	const apply = () => {
		if (!capture.value) return;
		capture.value.regex = regex;
		customTestMessage.value = null;
		onRegexEdit();
	};
	const isHandWritten =
		capture.value.regexEdited && !presets.some((v) => v.regex == capture.value?.regex);
	if (!isHandWritten) {
		apply();
		return;
	}
	confirm(
		t("triggers.slash_cmd.param_cmd_params_regex_replace_title"),
		t("triggers.slash_cmd.param_cmd_params_regex_replace_desc"),
	)
		.then(apply)
		.catch(() => {
			//User canceled
		});
}

function supportsHighlightAPI(): boolean {
	return typeof Highlight != "undefined" && typeof CSS != "undefined" && !!CSS.highlights;
}

/**
 * Highlights all {PLACEHOLDERS} with CSS highlight API
 */
function updateHighlights(): void {
	if (!supportsHighlightAPI()) return;
	const el = patternInputRef.value?.$el as HTMLElement | undefined;
	if (!el) {
		CSS.highlights.delete(HIGHLIGHT_NAME);
		return;
	}
	const textNodes: { node: Text; start: number }[] = [];
	let totalLength = 0;
	el.childNodes.forEach((node) => {
		if (node instanceof Text) {
			textNodes.push({ node, start: totalLength });
			totalLength += node.length;
		}
	});
	const fullText = textNodes.map((entry) => entry.node.data).join("");
	const highlight = new Highlight();
	const reg = /\{[a-z0-9_]+(?:\.\.\.)?\}/gi;
	let match: RegExpExecArray | null;
	while ((match = reg.exec(fullText)) != null) {
		const range = buildRange(textNodes, match.index, match.index + match[0].length);
		if (range) highlight.add(range);
	}
	CSS.highlights.set(HIGHLIGHT_NAME, highlight);
}

/**
 * Builds a Range from global text offsets, mapped onto the given text nodes
 */
function buildRange(
	textNodes: { node: Text; start: number }[],
	start: number,
	end: number,
): Range | null {
	let startNode: Text | null = null;
	let startOffset = 0;
	let endNode: Text | null = null;
	let endOffset = 0;
	for (const entry of textNodes) {
		const nodeEnd = entry.start + entry.node.length;
		if (!startNode && start >= entry.start && start <= nodeEnd) {
			startNode = entry.node;
			startOffset = start - entry.start;
		}
		if (end >= entry.start && end <= nodeEnd) {
			endNode = entry.node;
			endOffset = end - entry.start;
			break;
		}
	}
	if (!startNode || !endNode) return null;
	const range = new Range();
	range.setStart(startNode, startOffset);
	range.setEnd(endNode, endOffset);
	return range;
}

/**
 * Gets the caret position within the pattern field's text.
 * Returns -1 if the selection isn't inside the field.
 */
function getCaretIndex(): number {
	const el = patternInputRef.value?.$el as HTMLElement;
	const selection = window.getSelection();
	if (!el || !selection || selection.rangeCount == 0) return -1;
	const range = selection.getRangeAt(0);
	if (!el.contains(range.startContainer)) return -1;
	const preRange = document.createRange();
	preRange.selectNodeContents(el);
	preRange.setEnd(range.startContainer, range.startOffset);
	return preRange.toString().length;
}

/**
 * Memorizes the caret position so placeholders get inserted where the
 * user left it
 */
function onPatternCursor(): void {
	const index = getCaretIndex();
	if (index > -1) lastCaretIndex.value = index;
}

function focusPattern(): void {
	patternInputRef.value?.focus();
}

/**
 * Keeps triggerData.chatCommandParams in sync with the capture definition.
 * That list is consumed by the placeholders/conditions systems and remains
 * the fallback format for older clients.
 */
function syncParams(): void {
	const prevParams = props.triggerData.chatCommandParams || [];
	props.triggerData.chatCommandParams = tagList.value.map<TriggerChatCommandParam>(
		(tag) => prevParams.find((p) => p.tag.toUpperCase() == tag) || { type: "TEXT", tag },
	);
}

function copy(event: MouseEvent, tag: string): void {
	Utils.copyToClipboard("{" + tag + "}");
	gsap.fromTo(
		event.currentTarget,
		{ scale: 1.2 },
		{ duration: 0.5, scale: 1, ease: "back.out(1.7)" },
	);
}

onMounted(() => updateHighlights());

onBeforeUnmount(() => {
	if (supportsHighlightAPI()) CSS.highlights.delete(HIGHLIGHT_NAME);
});

watch(tagList, () => syncParams(), { immediate: true });
watch([patternValue, () => capture.value?.mode], () => nextTick(updateHighlights));
</script>

<style scoped lang="less">
.triggeractioncommandargumentparams {
	display: flex;
	flex-direction: column;
	gap: 0.5em;

	.head {
		display: flex;
		flex-direction: row;
		align-items: flex-start;
		gap: 0.5em;
		.icon {
			height: 1em;
			width: 1em;
			margin-top: 0.1em;
			flex-shrink: 0;
			object-fit: fill;
		}
		.title {
			display: flex;
			flex-direction: row;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.25em 0.75em;
			.label {
				flex: 1 1 auto;
			}
		}
		.description {
			font-size: 0.9em;
			opacity: 0.8;
			margin-top: 0.25em;
		}
	}

	.form {
		display: flex;
		flex-direction: column;
		gap: 0.5em;
		margin-left: 1.5em;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 0.25em;
	}

	.addBt {
		align-self: center;
	}

	.patternField {
		display: flex;
		flex-direction: row;
		align-items: center;
		padding: 0;
		cursor: text;
		overflow-x: auto;
		overflow-y: hidden;
		&::-webkit-scrollbar-thumb {
			background-color: var(--color-text-fade);
		}
		&::-webkit-scrollbar {
			height: 0.35em;
		}

		.cmdPrefix {
			opacity: 0.7;
			padding-left: 0.5em;
			margin-right: -0.25em;
			user-select: none;
		}

		.patternInput {
			flex-grow: 1;
			min-width: 0;
			padding: 0.4em 0.5em;
			white-space: pre;

			&::highlight(twitchat-cmd-param-token) {
				background-color: var(--color-primary);
				color: var(--color-light);
			}
		}
	}

	.regexInput {
		flex: 1;
		min-width: 0;
		font-family: "Courier New", monospace;
	}

	.regexField {
		display: flex;
		flex-direction: row;
		align-items: center;
		gap: 1px;
		.button {
			flex-shrink: 0;
		}
		& > * {
			border-radius: 0;
			&:first-child {
				border-top-left-radius: var(--border-radius);
				border-bottom-left-radius: var(--border-radius);
			}
			&:last-child {
				border-top-right-radius: var(--border-radius);
				border-bottom-right-radius: var(--border-radius);
			}
		}
	}

	.rows {
		display: flex;
		flex-direction: column;
		gap: 0.25em;
		.row {
			display: flex;
			flex-direction: row;
			gap: 1px;
			& > *:not(:first-child) {
				border-radius: 0;
				&:nth-child(2) {
					border-top-left-radius: var(--border-radius);
					border-bottom-left-radius: var(--border-radius);
				}
				&:last-child {
					border-top-right-radius: var(--border-radius);
					border-bottom-right-radius: var(--border-radius);
				}
			}
			.orderBt {
				height: 0.75em;
				padding-right: 0.35em;
				flex-shrink: 0;
				cursor: grab;
				align-self: center;
				&:active {
					cursor: grabbing;
				}
			}
			.name {
				flex: 1;
				min-width: 0;
				justify-content: flex-start;
				cursor: text;
				overflow: hidden;
				:deep(.editableField) {
					outline: none;
				}
				&:focus-within {
					outline: auto;
				}
			}
			select {
				flex: 0.75;
				min-width: 0;
			}
			.button {
				flex-shrink: 0;
			}
		}
	}

	.errors {
		white-space: pre-line;
		mark {
			white-space: pre;
			font-family: monospace;
		}
	}

	.test {
		display: flex;
		flex-direction: column;
		gap: 0.5em;

		.example {
			display: flex;
			flex-direction: row;
			align-items: center;
			.command {
				opacity: 0.8;
				flex-shrink: 0;
			}
			input {
				flex: 1;
				min-width: 0;
				background: transparent;
				box-shadow: none;
				font-weight: inherit;
				padding-left: 0;
				&:focus {
					outline: none;
				}
			}
		}
		.arrow {
			height: 0.75em;
			margin: 0 0.5em;
		}
		.values {
			display: grid;
			grid-template-columns: auto auto 1fr;
			align-items: center;
			justify-items: start;
			gap: 0.25em;
		}
		.quote {
			word-break: break-word;
		}
		.empty {
			font-style: italic;
			opacity: 0.7;
		}
		.failure {
			display: flex;
			flex-direction: row;
			align-items: flex-start;
			gap: 0.5em;
			font-size: 0.9em;
			.icon {
				height: 1em;
				flex-shrink: 0;
				margin-top: 0.1em;
			}
		}
		mark {
			cursor: pointer !important;
		}
	}
}
</style>
