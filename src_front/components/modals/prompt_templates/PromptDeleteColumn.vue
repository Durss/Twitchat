<template>
	<div class="promptdeletecolumn" v-if="column">
		<section class="group" v-for="group in groups" :key="group.id">
			<div class="groupHead">
				<Icon :name="group.icon" />
				<span class="title">{{ t(group.labelKey) }}</span>
				<label class="toggleGroup" :for="'deleteColAll_' + group.id">
					{{ t("chat.filters.select_all") }}
				</label>
				<ToggleButton
					small
					:inputId="'deleteColAll_' + group.id"
					:modelValue="isGroupSelected(group)"
					@update:modelValue="(value: boolean) => selectGroup(group, value)"
				/>
			</div>
			<div class="entries">
				<button
					type="button"
					class="entry"
					v-for="entry in group.entries"
					:key="entry.id"
					:class="{ selected: selected.has(entry.id) }"
					:aria-pressed="selected.has(entry.id)"
					@click="toggleEntry(entry)"
				>
					<Icon v-if="entry.icon" :name="entry.icon" />
					<span>{{ entry.label }}</span>
				</button>
			</div>
		</section>

		<template v-if="selected.size > 0">
			<div class="target single" v-if="targetOptions.length == 1">
				<span class="position" :class="{ vertical }" aria-hidden="true">
					<span
						v-for="col in columns"
						:key="col.id"
						:class="{ deleted: col.id == column.id, current: col.id == targetId }"
					></span>
				</span>
				<span>{{ t(singleTargetLabelKey) }}</span>
			</div>

			<fieldset class="target options" v-else>
				<legend class="title">{{ t("chat.delete_col.target_title") }}</legend>
				<label
					class="option"
					v-for="option in targetOptions"
					:key="option.id"
					:class="{ selected: option.id == targetId }"
				>
					<input
						type="radio"
						name="deleteColumnTarget"
						:value="option.id"
						v-model="targetId"
						:aria-label="
							t('chat.delete_col.option_aria', {
								INDEX: option.index + 1,
								TOTAL: columns.length,
								SUMMARY: option.summary,
							})
						"
					/>
					<span class="position" :class="{ vertical }" aria-hidden="true">
						<span
							v-for="col in columns"
							:key="col.id"
							:class="{ deleted: col.id == column.id, current: col.id == option.id }"
						></span>
					</span>
					<span class="summary">{{ option.summary }}</span>
				</label>
			</fieldset>
		</template>

		<div class="card-item alert lost" v-if="unselectedCount > 0">
			{{ t("chat.delete_col.lost_count", { COUNT: unselectedCount }, unselectedCount) }}
		</div>
	</div>
</template>

<script setup lang="ts">
import Icon from "@/components/Icon.vue";
import ToggleButton from "@/components/ToggleButton.vue";
import { storeParams as useStoreParams } from "@/store/params/storeParams";
import { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import { computed, reactive, ref } from "vue";
import { useI18n } from "vue-i18n";

interface Entry {
	id: string;
	label: string;
	icon?: string;
	/**
	 * Filters moved to the target column when the entry is selected
	 */
	selection: TwitchatDataTypes.ChatColumnFiltersSelection;
}

interface Group {
	id: "moderation" | "chat" | "activities";
	labelKey: string;
	icon: string;
	entries: Entry[];
}

const { t } = useI18n();
const storeParams = useStoreParams();
const props = defineProps<{
	payload?: TwitchatDataTypes.PromptTemplates["deleteColumn"]["payload"];
}>();

const column = computed(() =>
	storeParams.chatColumnsConfig.find((c) => c.id == props.payload?.columnId),
);

const columns = computed(() =>
	storeParams.chatColumnsConfig.concat().sort((a, b) => a.order - b.order),
);

//Needs column and columns, keep it below them
const targetId = ref(getDefaultTargetId());

const vertical = computed(() => storeParams.appearance.splitViewVertical.value === true);

const groups = computed((): Group[] => {
	const col = column.value;
	if (!col) return [];

	const exclusive = storeParams.getColumnExclusiveFilters(col);
	const criticalSubFilters = TwitchatDataTypes.MessageListCriticalChatMessageFilterTypes;
	const messagesLost = exclusive.filters.includes(TwitchatDataTypes.TwitchatMessageType.MESSAGE);
	const moderation: Entry[] = [];
	const chat: Entry[] = [];
	const activities: Entry[] = [];

	for (const f of TwitchatDataTypes.MessageListFilterTypes) {
		if (!exclusive.filters.includes(f.type)) continue;
		const entry: Entry = {
			id: f.type,
			label: t(f.labelKey),
			icon: f.icon,
			selection: { filters: [f.type], messageFilters: [] },
		};
		if (f.type == TwitchatDataTypes.TwitchatMessageType.MESSAGE) {
			//Chat messages come along with their non moderation sub filters
			entry.selection.messageFilters = exclusive.messageFilters.filter(
				(v) => !criticalSubFilters.includes(v),
			);
			chat.unshift(entry);
		} else if (f.type == TwitchatDataTypes.TwitchatMessageType.WHISPER) {
			chat.push(entry);
		} else if (TwitchatDataTypes.MessageListCriticalFilterTypes.includes(f.type)) {
			moderation.push(entry);
		} else {
			activities.push(entry);
		}
	}

	for (const f of TwitchatDataTypes.MessageListChatMessageFilterTypes) {
		if (!exclusive.messageFilters.includes(f.type)) continue;
		const critical = criticalSubFilters.includes(f.type);
		//Already part of the "chat messages" entry
		if (messagesLost && !critical) continue;
		const entry: Entry = {
			id: "sub_" + f.type,
			label: t(f.labelKey),
			icon: f.icon || undefined,
			selection: { filters: [], messageFilters: [f.type] },
		};
		if (critical) moderation.push(entry);
		else chat.push(entry);
	}

	const res: Group[] = [
		{
			id: "moderation",
			labelKey: "chat.filters.preset_moderation",
			icon: "mod",
			entries: moderation,
		},
		{
			id: "chat",
			labelKey: "chat.filters.preset_chat",
			icon: "whispers",
			entries: chat,
		},
		{
			id: "activities",
			labelKey: "chat.filters.preset_activities",
			icon: "stars",
			entries: activities,
		},
	];
	return res.filter((g) => g.entries.length > 0);
});

/**
 * Columns the messages can be moved to
 */
const targetOptions = computed(() =>
	columns.value
		.map((col, index) => ({ id: col.id, index, summary: summarizeColumn(col) }))
		.filter((option) => option.id != column.value?.id),
);

/**
 * Sentence telling where the messages go when there's only one possible destination
 */
const singleTargetLabelKey = computed(() => {
	const target = columns.value.find((c) => c.id == targetId.value);
	const before = (target?.order ?? 0) < (column.value?.order ?? 0);
	if (vertical.value)
		return before ? "chat.delete_col.target_single_up" : "chat.delete_col.target_single_down";
	return before ? "chat.delete_col.target_single_left" : "chat.delete_col.target_single_right";
});

const isValid = computed(() => {
	if (!column.value) return false;
	if (selected.size == 0) return true;
	return columns.value.some((c) => c.id == targetId.value && c.id != column.value!.id);
});

function getDefaultTargetId(): string {
	const col = column.value;
	if (!col) return "";
	const others = columns.value.filter((c) => c.id != col.id);
	const previous = others.filter((c) => c.order < col.order).pop();
	return (previous ?? others[0])?.id ?? "";
}

function isGroupSelected(group: Group): boolean {
	return group.entries.every((e) => selected.has(e.id));
}

function selectGroup(group: Group, select: boolean): void {
	for (const entry of group.entries) {
		if (select) selected.add(entry.id);
		else selected.delete(entry.id);
	}
}

const selected = reactive(new Set<string>(groups.value.flatMap((g) => g.entries.map((e) => e.id))));
const entryCount = computed(() => groups.value.reduce((acc, g) => acc + g.entries.length, 0));
const unselectedCount = computed(() => entryCount.value - selected.size);

/**
 * Describes a column by what it displays, that's how users tell them apart.
 * Chat messages and whispers first as they identify a column the most.
 * Get a short readable description of the column shows.
 */
function summarizeColumn(col: TwitchatDataTypes.ChatColumnsConfig): string {
	const rank = (type: TwitchatDataTypes.ChatColumnFilterType): number => {
		if (type == TwitchatDataTypes.TwitchatMessageType.MESSAGE) return 0;
		if (type == TwitchatDataTypes.TwitchatMessageType.WHISPER) return 1;
		return 2;
	};
	const labels = TwitchatDataTypes.MessageListFilterTypes.filter(
		(f) => col.filters[f.type] === true,
	)
		.sort((a, b) => rank(a.type) - rank(b.type))
		.map((f) => t(f.labelKey));
	if (labels.length == 0) return t("chat.delete_col.col_empty");
	const maxLabels = 3;
	const list = labels.slice(0, maxLabels).join(", ");
	if (labels.length <= maxLabels) return list;
	return t("chat.delete_col.col_summary_more", { LIST: list, COUNT: labels.length - maxLabels });
}

function toggleEntry(entry: Entry): void {
	if (selected.has(entry.id)) selected.delete(entry.id);
	else selected.add(entry.id);
}

function getResult(): TwitchatDataTypes.PromptTemplates["deleteColumn"]["result"] | undefined {
	if (!isValid.value) return undefined;
	const selection: TwitchatDataTypes.ChatColumnFiltersSelection = {
		filters: [],
		messageFilters: [],
	};
	for (const group of groups.value) {
		for (const entry of group.entries) {
			if (!selected.has(entry.id)) continue;
			selection.filters.push(...entry.selection.filters);
			selection.messageFilters.push(...entry.selection.messageFilters);
		}
	}
	return { targetId: targetId.value, selection };
}

// stuff expected by the PromptModal
defineExpose({ isValid, getResult });
</script>

<style scoped lang="less">
.promptdeletecolumn {
	display: flex;
	flex-direction: column;
	gap: 1em;

	.group {
		display: flex;
		flex-direction: column;
		gap: 0.5em;

		.groupHead {
			display: flex;
			flex-direction: row;
			align-items: center;
			gap: 0.5em;
			.icon {
				height: 1em;
				width: 1em;
				flex-shrink: 0;
			}
			.title {
				flex-grow: 1;
				font-weight: bold;
			}
			.toggleGroup {
				font-size: 0.85em;
				cursor: pointer;
			}
		}

		.entries {
			display: flex;
			flex-direction: row;
			flex-wrap: wrap;
			gap: 0.25em;

			.entry {
				display: flex;
				flex-direction: row;
				align-items: center;
				gap: 0.4em;
				padding: 0.3em 0.6em;
				font-size: 0.9em;
				opacity: 0.65;
				cursor: pointer;
				color: var(--color-text);
				border-radius: var(--border-radius);
				background-color: var(--background-color-fadest);
				transition:
					background-color 0.15s,
					opacity 0.15s;
				span {
					text-decoration: line-through;
				}
				.icon {
					height: 1em;
					width: 1em;
					flex-shrink: 0;
				}
				&:hover {
					opacity: 1;
				}
				&.selected {
					opacity: 1;
					color: var(--color-light);
					background-color: var(--color-primary);
					span {
						text-decoration: none;
					}
					&:hover {
						background-color: var(--color-primary-light);
					}
				}
				&:focus-visible {
					outline: 0.15em solid var(--color-text);
					outline-offset: 0.1em;
				}
			}
		}
	}

	//Small icon of the chat layout highlighting one column
	.position {
		display: inline-flex;
		flex-direction: row;
		gap: 0.15em;
		flex-shrink: 0;
		& > span {
			width: 0.6em;
			height: 1.2em;
			border-radius: 0.15em;
			background-color: var(--color-text-fadest);
			&.current {
				background-color: var(--color-secondary);
			}
			&.deleted {
				background: repeating-linear-gradient(
					-45deg,
					var(--color-alert) 0 0.1em,
					transparent 0.1em 0.25em
				);
			}
		}
		&.vertical {
			flex-direction: column;
			& > span {
				width: 1.8em;
				height: 0.4em;
			}
		}
	}

	.target {
		&.single {
			display: flex;
			flex-direction: row;
			align-items: center;
			gap: 0.75em;
			padding: 0.5em 0.75em;
			border-radius: var(--border-radius);
			background-color: var(--background-color-fadest);
		}

		&.options {
			display: flex;
			flex-direction: column;
			gap: 0.25em;
			min-width: 0;
			margin: 0;
			padding: 0;
			border: none;
			.title {
				padding: 0;
				margin-bottom: 0.5em;
				font-weight: bold;
			}
			.option {
				display: flex;
				flex-direction: row;
				align-items: center;
				gap: 0.75em;
				padding: 0.5em 0.75em;
				cursor: pointer;
				border: 0.15em solid transparent;
				border-radius: var(--border-radius);
				background-color: var(--background-color-fadest);
				transition:
					border-color 0.15s,
					background-color 0.15s;
				input {
					flex-shrink: 0;
				}
				.summary {
					flex-grow: 1;
				}
				&:hover {
					border-color: var(--color-text-fader);
				}
				&.selected {
					border-color: var(--color-secondary);
					background-color: var(--color-secondary-fadest);
				}
				&:has(input:focus-visible) {
					outline: 0.15em solid var(--color-text);
					outline-offset: 0.1em;
				}
			}
		}
	}

	.lost {
		text-align: center;
	}
}
</style>
