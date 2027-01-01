/**
 * This file contains necessary things for code mirror to auto complete placeholders and modifiers
 */
import {
	COUNTER_VALUE_PLACEHOLDER_PREFIX,
	VALUE_PLACEHOLDER_PREFIX,
} from "@/types/TriggerActionDataTypes";
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import {
	autocompletion,
	completionStatus,
	pickedCompletion,
	selectedCompletion,
	type Completion,
	type CompletionContext,
	type CompletionResult,
} from "@codemirror/autocomplete";
import type { EditorState, Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { parseArguments } from "./PlaceholderModifiers";
import modifiersDoc from "./PlaceholderModifiersDoc.json";

interface PlaceholderCompletionConfig {
	/**
	 * Read every time the list opens so it can change at any time
	 */
	getPlaceholders: () => TwitchatDataTypes.PlaceholderEntry[];
	/**
	 * Tells if a placeholder exists, case insensitive.
	 * Called for every brace before the caret on each typed character.
	 */
	isKnownTag: (tag: string) => boolean;
	/**
	 * Localized description of a placeholder
	 */
	getDescription: (entry: TwitchatDataTypes.PlaceholderEntry) => string;
	/**
	 * Category of a placeholder, see TriggerUtils.getPlaceholderCategory()
	 */
	getCategory: (entry: TwitchatDataTypes.PlaceholderEntry) => string;
	/**
	 * Localized name of a category
	 */
	categoryLabel: (category: string) => string;
	/**
	 * Localized text of the modifiers, key is relative to "placeholder_modifiers"
	 */
	modifierLabel: (key: string) => string;
}

/**
 * Where the caret is within a placeholder
 * - tag: on its name
 * - modifier: on the name of a modifier
 * - args: within the parentheses of a modifier
 * - end: after the parentheses of a modifier
 */
type PlaceholderPosition =
	| { type: "tag"; query: string }
	| { type: "modifier"; query: string; tag: string }
	| { type: "args"; quoted: boolean }
	| { type: "end" };

/**
 * Position on a name that can be completed
 */
type NamePosition = Extract<PlaceholderPosition, { query: string }>;

type ModifierDoc = (typeof modifiersDoc)[number];

/**
 * How far from the caret the opening brace is searched for
 */
const MAX_LOOKUP = 2000;
/**
 * Tags have no fixed charset, these are the ones that can't be part of one.
 * Keeps the list from staying opened when writing JSON.
 */
const TAG = /^[^\s{}.()"',:]*/;
const MODIFIER_NAME = /^\w*/;

/**
 * Tells where the end of given text is within a placeholder, null if it's not in one
 */
function getPlaceholderPosition(
	before: string,
	isKnownTag: (tag: string) => boolean,
): PlaceholderPosition | null {
	//The closest brace isn't always the right one, it can be the one of a complete
	//placeholder written in an argument, ex: {LIVE.bool("{USER} is live", "").
	for (let open = before.length - 1; open >= 0; open--) {
		//"{{" escapes a placeholder
		if (before[open] !== "{" || before[open - 1] === "{") continue;
		const position = getPositionFrom(before, open + 1, isKnownTag);
		if (position) return position;
	}
	return null;
}

/**
 * @param start index just after the opening brace
 */
function getPositionFrom(
	before: string,
	start: number,
	isKnownTag: (tag: string) => boolean,
): PlaceholderPosition | null {
	const tag = TAG.exec(before.slice(start))![0];
	let p = start + tag.length;
	if (p === before.length) return { type: "tag", query: tag };
	if (!isKnownTag(tag)) return null;

	while (before[p] === ".") {
		const from = p + 1;
		const query = MODIFIER_NAME.exec(before.slice(from))![0];
		p = from + query.length;
		if (p === before.length) return { type: "modifier", query, tag };
		if (!query) return null;
		if (before[p] === "(") {
			const args = parseArguments(before, p);
			//Not closed yet. If closing them isn't enough, that's because of an open quote
			if (!args) return { type: "args", quoted: !parseArguments(before + ")", p) };
			p = args.end;
			if (p === before.length) return { type: "end" };
		}
	}
	return null;
}

export function placeholderCompletion(config: PlaceholderCompletionConfig): Extension {
	const getPosition = (state: EditorState, pos: number) =>
		getPlaceholderPosition(
			state.sliceDoc(Math.max(0, pos - MAX_LOOKUP), pos),
			config.isKnownTag,
		);

	function getNamePosition(state: EditorState, pos: number): NamePosition | null {
		const position = getPosition(state, pos);
		return position && "query" in position ? position : null;
	}

	/**
	 * What can be written at given position, an exact match comes first
	 */
	function getOptions(position: NamePosition): Completion[] {
		return position.type == "tag"
			? getTagOptions(position.query, config)
			: getModifierOptions(position.query, position.tag, config);
	}

	function source(context: CompletionContext): CompletionResult | null {
		const position = getNamePosition(context.state, context.pos);
		if (!position) return null;
		const options = getOptions(position);
		if (options.length == 0) return null;
		return {
			from: context.pos - position.query.length,
			options,
			//Default filter is a fuzzy one, too many entries would match
			filter: false,
			getMatch: ({ label }) => {
				const index = getWordIndex(label, position.query);
				return [index, index + position.query.length];
			},
		};
	}

	/**
	 * Typing "." while the list is opened picks the selected entry and goes on with its modifiers
	 */
	function pickOnDot(view: EditorView, pos: number): boolean {
		if (!completionStatus(view.state)) return false;
		const position = getNamePosition(view.state, pos);
		if (!position?.query) return false;

		const options = getOptions(position);
		const query = position.query.toLowerCase();
		const selected = selectedCompletion(view.state)?.label;
		const picked =
			options.find((o) => o.label.toLowerCase() === query) ??
			options.find((o) => o.label === selected) ??
			options[0];
		if (!picked) return false;

		const from = pos - position.query.length;
		const insert = picked.label + ".";
		view.dispatch({
			changes: { from, to: getNameEnd(view.state, pos, position.type), insert },
			selection: { anchor: from + insert.length },
			scrollIntoView: true,
			//Opens the modifiers list
			userEvent: "input.type",
		});
		return true;
	}

	/**
	 * Typing a closing character that's already there steps over it
	 */
	function stepOver(view: EditorView, pos: number, text: string): boolean {
		if (view.state.sliceDoc(pos, pos + 1) !== text) return false;
		const position = getPosition(view.state, pos);
		if (!position) return false;
		if (position.type == "args" ? text != ")" || position.quoted : text != "}") return false;
		view.dispatch({ selection: { anchor: pos + 1 }, userEvent: "select" });
		return true;
	}

	return [
		autocompletion({
			override: [source],
			icons: false,
			activateOnTypingDelay: 0,
			tooltipClass: () => "placeholderCompletion",
		}),
		EditorView.inputHandler.of((view, from, to, text) => {
			if (from !== to || view.state.readOnly || view.state.selection.ranges.length > 1) {
				return false;
			}
			if (text === ".") return pickOnDot(view, from);
			if (text === "}" || text === ")") return stepOver(view, from, text);
			return false;
		}),
	];
}

function startsWith(value: string, query: string): boolean {
	return value.toLowerCase().startsWith(query.toLowerCase());
}

/**
 * Gets where the query is in given name, only at the start of one of its words.
 * Ex: "test" and "is_a" are in "THIS_IS_A_TEST", "est" isn't.
 * @returns -1 if not found
 */
function getWordIndex(name: string, query: string): number {
	name = name.toLowerCase();
	query = query.toLowerCase();
	let index = name.indexOf(query);
	while (index > 0 && !"_-".includes(name[index - 1]!)) {
		index = name.indexOf(query, index + 1);
	}
	return index;
}

/**
 * Moves the entry that's fully written first so it's the one selected
 */
function exactFirst(options: Completion[], query: string): Completion[] {
	const index = options.findIndex((o) => o.label.toLowerCase() === query.toLowerCase());
	if (index > 0) options.unshift(...options.splice(index, 1));
	return options;
}

function getTagOptions(query: string, config: PlaceholderCompletionConfig): Completion[] {
	const starting: TwitchatDataTypes.PlaceholderEntry[] = [];
	const containing: TwitchatDataTypes.PlaceholderEntry[] = [];
	for (const entry of config.getPlaceholders()) {
		if (entry.private === true) continue;
		const index = getWordIndex(entry.tag, query);
		if (index == 0) starting.push(entry);
		else if (index > 0) containing.push(entry);
	}
	const options = [...starting, ...containing].map((entry): Completion => {
		const option: Completion = {
			label: entry.tag,
			//Only a part of the list is rendered, don't translate everything
			get detail() {
				return config.getDescription(entry);
			},
			apply: applyTag,
		};
		//Global placeholders are grouped as on the PlaceholderSelector, the
		//contextual ones come first. Sections would only be noise when searching.
		const category = config.getCategory(entry);
		if (!query && category != "_trigger_") {
			const name = config.categoryLabel(category);
			option.section = { name, rank: category == "misc" ? 0 : 1 };
		}
		return option;
	});
	return exactFirst(options, query);
}

function getModifierOptions(
	query: string,
	tag: string,
	config: PlaceholderCompletionConfig,
): Completion[] {
	const tagU = tag.toUpperCase();
	const isValue =
		tagU.startsWith(COUNTER_VALUE_PLACEHOLDER_PREFIX) ||
		tagU.startsWith(VALUE_PLACEHOLDER_PREFIX);
	const options: Completion[] = [];
	modifiersDoc.forEach((doc, index) => {
		if (doc.valuesOnly && !isValue) return;
		//Aliases are only suggested when searching for them
		const names = [doc.name, ...(query ? doc.aliases : [])];
		for (const name of names) {
			if (!startsWith(name, query)) continue;
			options.push({
				label: name,
				detail: doc.params.length ? `(${doc.params.join(", ")})` : "",
				info: () => buildModifierInfo(doc, config),
				apply: (view, completion, from, to) =>
					applyModifier(view, completion, from, to, doc.params.length > 0),
				//Keeps the documentation's order
				section: query
					? undefined
					: { name: config.modifierLabel("categories." + doc.category), rank: index },
			});
		}
	});
	return exactFirst(options, query);
}

/**
 * End of the name the caret is on, so completing in the middle of it replaces it all.
 * Only if it's within a placeholder, otherwise typing "{" before a word would eat it.
 */
function getNameEnd(state: EditorState, pos: number, type: "tag" | "modifier"): number {
	const after = state.sliceDoc(pos, pos + 200);
	const length = (type == "tag" ? TAG : MODIFIER_NAME).exec(after)![0].length;
	const closing = type == "tag" ? ".}" : ".}(";
	const next = after[length];
	return next && closing.includes(next) ? pos + length : pos;
}

function applyTag(view: EditorView, completion: Completion, from: number, to: number): void {
	const end = getNameEnd(view.state, to, "tag");
	const next = view.state.sliceDoc(end, end + 1);
	const closed = next == "}" || next == ".";
	pick(view, completion, from, end, {
		insert: completion.label + (closed ? "" : "}"),
		//Step over the closing brace, but stay before existing modifiers
		caret: completion.label.length + (next == "." ? 0 : 1),
	});
}

function applyModifier(
	view: EditorView,
	completion: Completion,
	from: number,
	to: number,
	hasParams: boolean,
): void {
	const end = getNameEnd(view.state, to, "modifier");
	const next = view.state.sliceDoc(end, end + 1);
	const closing = next == "}" || next == "." ? "" : "}";
	//Arguments may already be there
	const suffix = next == "(" ? "" : (hasParams ? "()" : "") + closing;
	pick(view, completion, from, end, {
		insert: completion.label + suffix,
		//Within the parentheses or over the closing brace, but before existing modifiers
		caret: completion.label.length + (next == "." && !hasParams ? 0 : 1),
	});
}

function pick(
	view: EditorView,
	completion: Completion,
	from: number,
	to: number,
	result: { insert: string; caret: number },
): void {
	view.dispatch({
		changes: { from, to, insert: result.insert },
		selection: { anchor: from + result.caret },
		scrollIntoView: true,
		userEvent: "input.complete",
		annotations: pickedCompletion.of(completion),
	});
}

/**
 * Panel displayed next to the selected modifier
 */
function buildModifierInfo(doc: ModifierDoc, config: PlaceholderCompletionConfig): Node {
	const labels = "modifiers." + doc.name;
	const holder = document.createElement("div");
	const add = (parent: Element, tag: string, text: string) => {
		const node = parent.appendChild(document.createElement(tag));
		node.textContent = text;
		return node;
	};
	add(holder, "p", config.modifierLabel(labels + ".description"));
	if (doc.params.length > 0) {
		const list = holder.appendChild(document.createElement("ul"));
		for (const param of doc.params) {
			const item = list.appendChild(document.createElement("li"));
			add(item, "strong", param);
			item.append(" " + config.modifierLabel(labels + ".params." + param));
		}
	}
	for (const example of doc.examples) add(holder, "code", example);
	return holder;
}
