<template>
	<div
		class="triggeractionstreamsocketpointsentry triggerActionForm"
		v-if="action.streamsocketPointsData"
	>
		<div class="card-item info warn" v-if="!storeStreamSocket.connected">
			<Icon name="info" alt="info" theme="light" />
			<i18n-t
				scope="global"
				class="label"
				tag="p"
				keypath="triggers.actions.streamsocket_points.need_to_connect"
			>
				<template #LINK>
					<a @click="openConnectForm()">{{
						t("triggers.actions.streamsocket_points.need_to_connect_link")
					}}</a>
				</template>
			</i18n-t>
		</div>

		<ParamItem
			:paramData="param_userSource"
			v-model="action.streamsocketPointsData.userSource"
		/>
		<ParamItem :paramData="param_points" v-model="action.streamsocketPointsData.points" />
		<ParamItem :paramData="param_message" v-model="action.streamsocketPointsData.message" />

		<div class="card-item info">
			<Icon name="info" alt="info" />
			<p class="label">{{ t("triggers.actions.streamsocket_points.not_persisted") }}</p>
		</div>
	</div>
</template>

<script setup lang="ts">
import Icon from "@/components/Icon.vue";
import ParamItem from "@/components/params/ParamItem.vue";
import { useTriggerActionPlaceholders } from "@/composables/useTriggerActionPlaceholders";
import { storeParams as useStoreParams } from "@/store/params/storeParams";
import { storeStreamSocket as useStoreStreamSocket } from "@/store/streamsocket/storeStreamSocket";
import {
	COUNTER_EDIT_SOURCE_SENDER,
	COUNTER_VALUE_PLACEHOLDER_PREFIX,
	type ITriggerPlaceholder,
	type TriggerActionStreamSocketPointsData,
	type TriggerData,
} from "@/types/TriggerActionDataTypes";
import { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import TriggerUtils from "@/utils/TriggerUtils";
import { onBeforeMount, ref } from "vue";
import { useI18n } from "vue-i18n";

const props = defineProps<{
	action: TriggerActionStreamSocketPointsData;
	triggerData: TriggerData;
}>();

const { t } = useI18n();
const storeParams = useStoreParams();
const storeStreamSocket = useStoreStreamSocket();

const param_userSource = ref<TwitchatDataTypes.ParameterData<string, string>>({
	type: "list",
	value: "",
	icon: "user",
	searchable: true,
	labelKey: "triggers.actions.streamsocket_points.param_user",
});
const param_points = ref<TwitchatDataTypes.ParameterData<string>>({
	type: "string",
	value: "",
	maxLength: 100,
	icon: "coin",
	labelKey: "triggers.actions.streamsocket_points.param_points",
});
const param_message = ref<TwitchatDataTypes.ParameterData<string>>({
	type: "string",
	value: "",
	maxLength: 128,
	longText: true,
	softMaxLength: true,
	labelKey: "triggers.actions.streamsocket_points.param_message",
});

onBeforeMount(() => {
	if (!props.action.streamsocketPointsData) {
		props.action.streamsocketPointsData = {
			userSource: COUNTER_EDIT_SOURCE_SENDER,
			points: "100",
			message: "",
		};
	}
});

useTriggerActionPlaceholders(props.action, props.triggerData, onPlaceholderUpdate);

/**
 * Called when the available placeholder list is updated
 */
function onPlaceholderUpdate(list: ITriggerPlaceholder<any>[]): void {
	param_points.value.placeholderList = list;
	param_message.value.placeholderList = list;
	param_userSource.value.listValues = [
		{
			labelKey: "triggers.actions.streamsocket_points.user_source_sender",
			value: COUNTER_EDIT_SOURCE_SENDER,
		},
		//Add placeholders that may contain a user name (chat command params included)
		...TriggerUtils.getPlaceholderGroupedListValues(
			list.filter((v) => v.tag.indexOf(COUNTER_VALUE_PLACEHOLDER_PREFIX) == -1),
		),
	];
}

function openConnectForm(): void {
	storeParams.openParamsPage(
		TwitchatDataTypes.ParameterPages.CONNECTIONS,
		TwitchatDataTypes.ParamDeepSections.STREAMSOCKET,
	);
}
</script>
