<template>
	<div class="paramsaccountpatreon">
		<Icon name="loader" v-if="authenticating" />

		<!-- Premium: early supporter (lifetime granted as thank you) -->
		<div class="statusBlock" v-else-if="storeAuth.premiumType == 'earlyDonor'">
			<div class="card-item premium statusCard">
				<Icon name="gift" theme="light" />
				<div class="statusContent">
					<div class="statusTitle">{{ t("premium.early_donor1") }}</div>
					<i18n-t
						class="supportCta"
						scope="global"
						tag="p"
						keypath="premium.early_donor2"
					>
						<template #LINK>
							<a href="https://www.patreon.com/join/durss" target="_blank">{{
								t("premium.early_donor2_link")
							}}</a>
						</template>
						<template #DONATE>
							<a href="#" @click.prevent="openDonate(false)">{{
								t("premium.early_donor2_donate")
							}}</a>
						</template>
					</i18n-t>
				</div>
			</div>
		</div>

		<!-- Premium: gifted by someone -->
		<div class="statusBlock" v-else-if="storeAuth.premiumType == 'gifted'">
			<div class="card-item premium statusCard">
				<Icon name="gift" theme="light" />
				<div class="statusContent">
					<div class="statusTitle">{{ t("premium.gifted") }}</div>
					<i18n-t
						class="supportCta"
						scope="global"
						tag="p"
						keypath="premium.early_donor2"
					>
						<template #LINK>
							<a href="https://www.patreon.com/join/durss" target="_blank">{{
								t("premium.early_donor2_link")
							}}</a>
						</template>
						<template #DONATE>
							<a href="#" @click.prevent="openDonate(false)">{{
								t("premium.early_donor2_donate")
							}}</a>
						</template>
					</i18n-t>
				</div>
			</div>
		</div>

		<!-- Premium: lifetime (donated enough) -->
		<div class="statusBlock" v-else-if="storeAuth.premiumType == 'lifetime'">
			<div class="card-item premium statusCard">
				<Icon name="premium" theme="light" />
				<div class="statusContent">
					<div class="statusTitle">{{ t("premium.premium_donor1") }}</div>
				</div>
			</div>
			<i18n-t class="supportCta" scope="global" tag="p" keypath="premium.early_donor2">
				<template #LINK>
					<a href="https://www.patreon.com/join/durss" target="_blank">{{
						t("premium.early_donor2_link")
					}}</a>
				</template>
				<template #DONATE>
					<a href="#" @click.prevent="openDonate(false)">{{
						t("premium.early_donor2_donate")
					}}</a>
				</template>
			</i18n-t>
		</div>

		<!-- Connected to Patreon -->
		<template v-else-if="connected || storeAuth.premiumType == 'patreon'">
			<!-- Active Patreon member = Premium -->
			<template v-if="storeAuth.premiumType == 'patreon'">
				<div class="card-item premium statusCard">
					<Icon name="premium" theme="light" />
					<div class="statusContent">
						<div class="statusTitle">{{ t("patreon.is_member") }}</div>
						<div class="statusDetails">{{ t("patreon.is_member_details") }}</div>
					</div>
				</div>
			</template>

			<!-- Linked but not a paying member -->
			<template v-else-if="!authenticating">
				<div class="card-item secondary statusCard left">
					<Icon name="premium" theme="light" />
					<div class="statusContent">
						<div class="statusTitle">{{ t("patreon.is_not_member") }}</div>
						<div class="statusDetails">{{ t("patreon.is_not_member_details") }}</div>
						<i18n-t scope="global" tag="p" class="supportCta" keypath="patreon.info">
							<template #LINK>
								<a href="https://www.patreon.com/join/durss" target="_blank">{{
									t("patreon.info_link")
								}}</a>
							</template>
						</i18n-t>
					</div>
				</div>
			</template>
		</template>

		<!-- Not connected: the two ways to get Premium -->
		<div class="offers" v-else>
			<div class="card-item offer monthly premium">
				<Icon name="patreon" theme="light" />
				<div class="offerTitle">{{ t("patreon.offer_monthly_title") }}</div>
				<div class="offerDetails">{{ t("patreon.offer_monthly_details") }}</div>
				<TTButton
					type="link"
					href="https://www.patreon.com/join/durss"
					target="_blank"
					icon="newtab"
					light
					premium
					>{{ t("patreon.offer_monthly_bt") }}</TTButton
				>
			</div>

			<div class="linkAccount">
				<span>{{ t("patreon.offer_link_info") }}</span>
				<TTButton icon="patreon" @click="authenticate()" :loading="redirecting" premium>{{
					t("patreon.linkBt")
				}}</TTButton>
			</div>

			<div class="card-item offer lifetime secondary">
				<Icon name="coin" theme="light" />
				<div class="offerTitle">{{ t("patreon.offer_lifetime_title") }}</div>
				<div class="offerPrice">{{ $config.LIFETIME_DONOR_VALUE }}€</div>
				<div class="offerDetails">{{ t("patreon.offer_lifetime_details") }}</div>
				<TTButton icon="coin" @click="openDonate()" light secondary>{{
					t("patreon.offer_lifetime_bt")
				}}</TTButton>
			</div>

			<div v-if="patreonDown" class="card-item alert apiDown">
				<Icon name="alert" theme="light" />
				{{ t("patreon.api_down") }}
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import Icon from "@/components/Icon.vue";
import TTButton from "@/components/TTButton.vue";
import { storeAuth as useAuthStore } from "@/store/auth/storeAuth";
import { storeParams as useParamsStore } from "@/store/params/storeParams";
import { storePatreon as usePatreonStore } from "@/store/patreon/storePatreon";
import { TwitchatDataTypes } from "@/types/TwitchatDataTypes";
import ApiHelper from "@/utils/ApiHelper";
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";

const { t } = useI18n();
const storeAuth = useAuthStore();
const storeParams = useParamsStore();
const storePatreon = usePatreonStore();

const patreonDown = ref(false);
const redirecting = ref(false);
const authenticating = ref(false);

const connected = computed(() => storePatreon.connected);

onMounted(async () => {
	const { json } = await ApiHelper.call("patreon/isApiDown", "GET");
	patreonDown.value = json.data.isDown === true;

	authenticating.value = true;
	await storePatreon.completeOAuthFlow(true);
	authenticating.value = false;
});

async function authenticate(): Promise<void> {
	redirecting.value = true;
	document.location = await storePatreon.getOAuthURL(true);
}

function openDonate(premiumMode: boolean = true): void {
	if (premiumMode) {
		storeParams.openParamsPage("donate", TwitchatDataTypes.ParamDeepSections.PREMIUM);
	} else {
		storeParams.openParamsPage("donate");
	}
}
</script>

<style scoped lang="less">
.paramsaccountpatreon {
	width: 100%;
	container: patreonOffers / inline-size;
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 0.75em;

	.statusBlock {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75em;
		width: 100%;
	}

	.statusCard {
		display: flex;
		flex-direction: row;
		align-items: center;
		gap: 0.75em;
		width: 100%;
		padding: 0.75em 1em;
		&.left {
			.statusContent {
				text-align: left;
			}
		}
		.icon {
			width: 2.5em;
			height: 2.5em;
			min-width: 2.5em;
		}
		.statusContent {
			flex-grow: 1;
			text-align: center;
			.statusTitle {
				font-weight: bold;
				line-height: 1.3em;
			}
			.statusDetails {
				font-size: 0.85em;
				margin-top: 0.25em;
				opacity: 0.9;
				line-height: 1.3em;
				white-space: pre-line;
			}
		}
	}

	.supportCta {
		text-align: center;
		font-style: italic;
		font-size: 0.9em;
		opacity: 0.8;
		white-space: pre-line;
		margin-top: 0.25em;
		a {
			font-style: normal;
			font-weight: bold;
		}
	}

	.offers {
		width: 100%;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.75em;

		//Link button sits under the monthly card, both cards share row 1 so they get the same height
		.monthly {
			grid-area: 1 / 1;
		}
		.linkAccount {
			grid-area: 2 / 1;
		}
		.lifetime {
			grid-area: 1 / 2;
		}
		.apiDown {
			grid-column: 1 / -1;
		}
	}

	//Stack cards when too narrow, DOM order keeps the link button under the monthly card
	@container patreonOffers (max-width: 28em) {
		.offers {
			grid-template-columns: 1fr;
			.monthly,
			.linkAccount,
			.lifetime,
			.apiDown {
				grid-area: auto;
			}
		}
	}

	.offer {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.5em;
		padding: 1em;
		text-align: center;
		& > .icon {
			height: 2.5em;
		}
		.offerTitle {
			font-weight: bold;
			font-size: 1.2em;
			line-height: 1.3em;
		}
		.offerPrice {
			font-weight: bold;
			font-size: 2em;
			line-height: 1em;
			// color: var(--color-secondary);
		}
		.offerDetails {
			line-height: 1.3em;
			opacity: 0.9;
		}
		.button {
			//Aligns buttons of both cards at the bottom
			margin-top: auto;
		}
	}

	.linkAccount {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25em;
		font-size: 0.9em;
		span {
			opacity: 0.8;
		}
	}

	.apiDown {
		white-space: pre-line;
		line-height: 1.25em;
		text-align: center;
		margin-top: 1em;
		.icon {
			height: 1em;
			margin-right: 0.5em;
		}
	}
}
</style>
