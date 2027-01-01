<template>
	<div class="tabmenu">
		<div
			v-for="(item, index) in items"
			:class="{ selected: value == item.value, tabItem: true, small: props.small }"
		>
			<TTButton
				class="tabButton"
				@click="setValue(item.value)"
				autoHideLabel
				v-tooltip="item.tooltip"
				:icon="item.icon"
				:big="props.big"
				:small="props.small"
				:primary="
					(themes && themes.length > index && themes[index] == 'primary') || props.primary
				"
				:secondary="
					(themes && themes.length > index && themes[index] == 'secondary') ||
					props.secondary
				"
				:alert="
					(themes && themes.length > index && themes[index] == 'alert') || props.alert
				"
				:premium="
					(themes && themes.length > index && themes[index] == 'premium') || props.premium
				"
				:selected="value == item.value"
				>{{ item.label }}</TTButton
			>
		</div>
	</div>
</template>

<script setup lang="ts" generic="T">
import { ref, computed, onMounted } from "vue";
import TTButton from "./TTButton.vue";

const props = withDefaults(
	defineProps<{
		big?: boolean;
		small?: boolean;
		secondary?: boolean;
		primary?: boolean;
		alert?: boolean;
		premium?: boolean;
		values?: T[];
		labels?: string[];
		icons?: string[];
		tooltips?: string[];
		themes?: string[];
		modelValue?: T;
	}>(),
	{
		big: false,
		small: false,
		secondary: false,
		primary: false,
		alert: false,
		premium: false,
		values: () => [],
		labels: () => [],
		icons: () => [],
		tooltips: () => [],
		themes: () => [],
	},
);

const emit = defineEmits<{
	"update:modelValue": [value: T | undefined];
	change: [value: T | undefined];
}>();

const value = ref<T | undefined>();

const items = computed(() => {
	let res: { value: T | undefined; label?: string; icon?: string; tooltip?: string }[] = [];
	let maxLength = Math.max(props.labels.length, props.icons.length, props.values.length);
	for (let i = 0; i < maxLength; i++) {
		let label: string | undefined = undefined;
		let icon: string | undefined = undefined;
		let tooltip: string | undefined = undefined;
		let itemValue: T | undefined = undefined;
		if (i < props.labels.length) label = props.labels[i];
		if (i < props.icons.length) icon = props.icons[i];
		if (i < props.values.length) itemValue = props.values[i];
		if (i < props.tooltips.length) tooltip = props.tooltips[i];
		res.push({ value: itemValue, label, icon, tooltip });
	}
	return res;
});

function setValue(newValue: T | undefined): void {
	value.value = newValue;
	emit("update:modelValue", newValue);
	emit("change", newValue);
}

onMounted(() => {
	value.value = props.modelValue;
	if (value.value === undefined) value.value = props.values[0];
	if (props.modelValue != value.value) {
		emit("update:modelValue", value.value);
		emit("change", value.value);
	}
});
</script>

<style scoped lang="less">
.tabmenu {
	display: flex;
	flex-direction: row;
	row-gap: 5px;
	overflow: hidden;
	overflow-x: auto;

	&::-webkit-scrollbar {
		height: 4px;
	}

	.tabItem {
		flex-grow: 1;
		position: relative;
		display: flex;
		flex-direction: column;
		.tabButton {
			width: 100%;
			z-index: 1;
		}
		&:first-child {
			.tabButton {
				border-top-right-radius: 0;
				border-bottom-right-radius: 0;
			}
			&::before {
				display: none;
			}
		}

		&:not(:last-child) {
			.tabButton {
				border-right: 1px solid var(--color-light);
			}
		}

		&:not(:first-child):not(:last-child) {
			.tabButton {
				border-radius: 0;
			}
		}

		&:last-child {
			.tabButton {
				border-top-left-radius: 0;
				border-bottom-left-radius: 0;
			}
			&::after {
				display: none;
			}
		}

		--gradient-size: 0.75em;

		&::before {
			left: 0;
			background-image: linear-gradient(
				-90deg,
				var(--color-dark-fader),
				var(--color-dark-transparent)
			);
		}
		&::after {
			right: 0;
			background-image: linear-gradient(
				90deg,
				var(--color-dark-fader),
				var(--color-dark-transparent)
			);
		}

		&::before,
		&::after {
			content: "";
			position: absolute;
			top: 5%;
			width: var(--gradient-size);
			height: 90%;
			filter: blur(2px);
			transition: all 0.25s;
		}

		&.selected {
			z-index: 2;
			position: relative;
			&::before {
				left: calc(-1 * var(--gradient-size));
			}
			&::after {
				right: calc(-1 * var(--gradient-size));
			}
		}
	}

	.tabItem.small {
		&::before,
		&::after {
			--gradient-size: 0.25em;
		}
	}
}
</style>
