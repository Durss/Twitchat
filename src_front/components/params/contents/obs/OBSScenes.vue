<template>
	<div class="obsscenes">
		<div v-if="sceneParams.length == 0" class="card-item secondary noScene">
			{{ t("obs.scenes_empty") }}
		</div>
		<div class="list" v-else>
			<ParamItem
				v-for="p in sceneParams"
				class="row"
				:key="p.storage!.sceneUuid"
				:paramData="p"
				@blur="onSceneCommandUpdate()"
				ref="param"
			/>
		</div>

		<div class="list missing" v-if="sceneParams.length > 0 && unlistedCommands.length > 0">
			<div class="card-item info">
				<Icon name="alert" />
				<span>{{ t("obs.scenes_missing") }}</span>
			</div>
			<div
				class="card-item entry"
				v-for="c in unlistedCommands"
				:key="c.scene.sceneUuid || c.scene.sceneName"
			>
				<span class="scene">{{ c.scene.sceneName }}</span>
				<span class="command">{{ c.command }}</span>
				<TTButton
					icon="trash"
					alert
					:aria-label="t('global.delete')"
					v-tooltip="t('global.delete')"
					@click="deleteCommand(c)"
				/>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import Icon from "@/components/Icon.vue";
import TTButton from "@/components/TTButton.vue";
import { storeOBS as useStoreOBS } from "@/store/obs/storeOBS";
import type { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import OBSWebsocket from "@/utils/OBSWebsocket";
import { gsap } from "gsap/gsap-core";
import {
	computed,
	nextTick,
	onMounted,
	ref,
	useTemplateRef,
	watch,
	type ComponentPublicInstance,
} from "vue";
import { useI18n } from "vue-i18n";
import ParamItem from "../../ParamItem.vue";

const { t } = useI18n();
const storeOBS = useStoreOBS();

const param = useTemplateRef<ComponentPublicInstance[]>("param");

const sceneParams = ref<
	TwitchatDataTypes.ParameterData<
		string,
		unknown,
		unknown,
		{ sceneIndex: number; sceneName: string; sceneUuid?: string; canvasUuid?: string }
	>[]
>([]);

const editableParams = computed(() => sceneParams.value.filter((v) => v.disabled !== true));

/**
 * Commands that do no match any current OBS scene.
 * Could be because user switched to another scene colletion or simply
 * deleted the scene(s)
 */
const unlistedCommands = computed(() =>
	storeOBS.sceneCommands.filter(
		(c) =>
			!editableParams.value.some(
				({ storage }) =>
					(storage!.sceneUuid && storage!.sceneUuid === c.scene.sceneUuid) ||
					storage!.sceneName === c.scene.sceneName,
			),
	),
);

onMounted(() => {
	watch(
		() => OBSWebsocket.instance.connected.value,
		() => {
			listScenes();
		},
	);
	listScenes();
});

function onSceneCommandUpdate(): void {
	const params = editableParams.value
		.filter((v) => (v.value ?? "") != "")
		.map((v) => {
			let obj: TwitchatDataTypes.OBSSceneCommand = {
				scene: {
					sceneIndex: v.storage!.sceneIndex,
					sceneName: v.storage!.sceneName,
					sceneUuid: v.storage!.sceneUuid,
					canvasUuid: v.storage!.canvasUuid,
				},
				command: v.value,
			};
			return obj;
		});
	// keep unlisted commands in case user switched to another scene collection
	storeOBS.setOBSSceneCommands([...params, ...unlistedCommands.value]);
}

/**
 * Deletes given command
 */
function deleteCommand(command: TwitchatDataTypes.OBSSceneCommand): void {
	storeOBS.setOBSSceneCommands(storeOBS.sceneCommands.filter((v) => v !== command));
}

async function listScenes(): Promise<void> {
	sceneParams.value = [];
	const res = await OBSWebsocket.instance.getScenes();
	const storedScenes = storeOBS.sceneCommands;
	let hasMultipleCanvases = OBSWebsocket.instance.canvasList.length > 1;
	for (let i = 0; i < res.length; i++) {
		const scene = res[i]!;
		const disabled =
			OBSWebsocket.instance.supportsCanvases && scene.canvas?.canvasFlags.MAIN === false;
		// search scene by ID first, then by name
		const storedScene =
			storedScenes.find((s) => s.scene.sceneUuid && s.scene.sceneUuid === scene.sceneUuid) ??
			storedScenes.find(
				(s) =>
					s.scene.sceneName === scene.sceneName &&
					!res.some((v) => v.sceneUuid && v.sceneUuid === s.scene.sceneUuid),
			);
		const value = storedScene && !disabled ? storedScene.command : "";
		sceneParams.value.push({
			type: "string",
			value,
			label:
				hasMultipleCanvases && scene.canvas
					? `${scene.sceneName}\n(${scene.canvas.canvasName})`
					: scene.sceneName,
			storage: { ...scene, canvasUuid: scene.canvas?.canvasUuid },
			placeholder: "!command",
			tooltipKey: disabled ? "obs.scenes_canvas_not_supported" : undefined,
			disabled,
		});
	}
	await nextTick();
	const items = (param.value ?? []).map((v) => v.$el);
	gsap.from(items, {
		height: 0,
		paddingTop: 0,
		marginTop: 0,
		paddingBottom: 0,
		marginBottom: 0,
		duration: 0.25,
		stagger: 0.05,
		clearProps: "all",
	});
}
</script>

<style scoped lang="less">
.obsscenes {
	.noScene {
		text-align: center;
	}

	.list {
		gap: 0.25em;
		display: flex;
		flex-direction: column;
		.row {
			:deep(input),
			:deep(.inputHolder) {
				flex-basis: 150px;
				flex-grow: unset !important;
			}
		}
	}

	.missing {
		margin-top: 1em;
		.info {
			background-color: var(--color-secondary-fader);
			.icon {
				height: 1em;
				margin-right: 0.5em;
				vertical-align: middle;
			}
		}
		.entry {
			gap: 0.5em;
			display: flex;
			flex-direction: row;
			align-items: center;
			.scene {
				flex-grow: 1;
				word-break: break-word;
			}
			.command {
				font-weight: bold;
				word-break: break-word;
			}
		}
	}
}
</style>
