<template>
	<div class="home" ref="rootEl">
		<div class="home-gradient-bg"></div>

		<div class="floatingLetters" aria-hidden="true">
			<span v-for="(l, i) in pageLetters" :key="i" class="letter" :style="l.style">
				<img
					class="drift"
					alt=""
					:src="$asset('img/homepage/letters/' + l.char + '.svg')"
					:style="l.driftStyle"
				/>
			</span>
		</div>

		<div class="page" :inert="showLogin">
			<header
				ref="topBarEl"
				class="topBar"
				:class="{ scrolled: scrolled || showBurgerMenu }"
				@keydown.esc="showBurgerMenu = false"
			>
				<div class="wrapper">
					<a
						href="#top"
						class="topLogo"
						:aria-label="$t('home.nav.back_to_top')"
						@click.prevent="scrollToSection('top')"
					>
						<img src="@/assets/logo.svg" alt="" />
					</a>

					<div id="homeMenu" class="topMenu" :class="{ open: showBurgerMenu }">
						<nav class="navLinks" :aria-label="$t('home.nav.label')">
							<a
								v-for="item in navItems"
								:key="item.id"
								:href="'#' + item.id"
								:class="{ active: activeSection == item.id }"
								:aria-current="activeSection == item.id ? 'location' : undefined"
								@click.prevent="scrollToSection(item.id)"
								>{{ $t(item.label) }}</a
							>
						</nav>

						<div class="topSettings">
							<label class="lang">
								<select
									v-model="$i18n.locale"
									:aria-label="$t('home.nav.language')"
								>
									<option
										:value="lang"
										v-for="lang in enabledLocales"
										:key="lang"
									>
										{{ $t("global.lang_label", 1, { locale: lang }) }}
									</option>
								</select>
								<Icon name="arrowDown" class="chevron" />
							</label>

							<ThemeSelector class="themeSelector" />
						</div>
					</div>

					<button type="button" class="headerLoginBt bigButton" @click="openLogin()">
						<Icon name="twitch" class="twitchIcon" />
						<span>{{ $t("home.loginBt") }}</span>
					</button>

					<button
						type="button"
						class="burgerBt"
						aria-controls="homeMenu"
						:aria-expanded="showBurgerMenu"
						:aria-label="$t('home.nav.menu')"
						@click="showBurgerMenu = !showBurgerMenu"
					>
						<span class="bars"></span>
					</button>
				</div>
			</header>

			<section id="top" class="hero" data-nav="">
				<div class="wrapper">
					<img class="heroLogo" src="@/assets/logo.svg" alt="Twitchat" />

					<i18n-t
						scope="global"
						keypath="home.hero.title"
						tag="h1"
						class="title sectionTitle"
					>
						<template #accent>
							<span class="accent">{{ $t("home.hero.title_accent") }}</span>
						</template>
					</i18n-t>

					<figure class="heroQuote">
						<blockquote>
							<span class="quoteText">{{ $t("home.hero.quote") }}</span>
						</blockquote>
						<figcaption>{{ $t("home.hero.quote_author") }}</figcaption>
					</figure>

					<button type="button" class="loginBt bigButton" @click="showLogin = true">
						<Icon name="twitch" class="twitchIcon" />
						<span>{{ $t("home.hero.loginBt") }}</span>
					</button>

					<div class="socials">
						<a
							class="social discord bigButton"
							:href="Config.instance.DISCORD_URL"
							target="_blank"
						>
							<Icon name="discord" />{{ $t("home.hero.discordBt")
							}}<span class="srOnly"> ({{ $t("global.opens_new_tab") }})</span>
						</a>
						<a
							class="social elgato bigButton"
							href="https://apps.elgato.com/plugins/fr.twitchat"
							target="_blank"
						>
							<Icon name="elgato" />{{ $t("home.hero.streamdeckBt")
							}}<span class="srOnly"> ({{ $t("global.opens_new_tab") }})</span>
						</a>
						<a
							class="social youtube bigButton"
							:href="Config.instance.YOUTUBE_URL"
							target="_blank"
						>
							<Icon name="youtube" />{{ $t("home.hero.youtubeBt")
							}}<span class="srOnly"> ({{ $t("global.opens_new_tab") }})</span>
						</a>
					</div>
				</div>

				<div class="preview" :class="{ twoColumns: previewTwoColumns }">
					<HomeChatPreview v-model:twoColumns="previewTwoColumns" />
					<img class="previewShadow" src="@/assets/img/homepage/shadow.png" alt="" />
				</div>
			</section>

			<section id="features" class="features" data-nav="features">
				<i18n-t scope="global" keypath="home.features.title" tag="h2" class="sectionTitle">
					<template #accent>
						<span class="accent">{{ $t("home.features.title_accent") }}</span>
					</template>
				</i18n-t>

				<div class="wrapper">
					<div
						v-for="(h, index) in highlights"
						:key="h.id"
						class="row"
						:class="{ flip: index % 2 == 1 }"
					>
						<div class="media">
							<img
								v-if="h.id == 'triggers'"
								class="triggersShot"
								loading="lazy"
								:src="$asset('img/homepage/triggers.png')"
								:width="h.width"
								:height="h.height"
								:alt="$t('home.features.highlights.triggers.alt')"
							/>

							<div v-else class="innerMedia tilt">
								<template v-if="h.video">
									<!-- Muted, otherwise browsers block the autoplay -->
									<video
										:src="$asset('img/homepage/' + h.video)"
										:width="h.width"
										:height="h.height"
										:aria-label="
											$t('home.features.highlights.' + h.id + '.alt')
										"
										:autoplay="!reduceMotion"
										muted
										loop
										playsinline
										@play="videoPlaying[h.id] = true"
										@pause="videoPlaying[h.id] = false"
									></video>
									<button
										type="button"
										class="videoBt"
										:aria-label="
											$t(
												videoPlaying[h.id]
													? 'home.features.video_pause'
													: 'home.features.video_play',
											)
										"
										@click="toggleVideo($event)"
									>
										<Icon
											:name="videoPlaying[h.id] ? 'pause' : 'play'"
											theme="light"
										/>
									</button>
								</template>
								<img
									v-else
									loading="lazy"
									:src="$asset('img/homepage/' + h.image)"
									:width="h.width"
									:height="h.height"
									:alt="$t('home.features.highlights.' + h.id + '.alt')"
								/>
							</div>
						</div>

						<div class="dot">
							<span class="dot grain"><Icon :name="h.icon" /></span>
						</div>

						<div class="text">
							<h3 class="sectionTitle">
								{{ $t("home.features.highlights." + h.id + ".title") }}
							</h3>
							<p v-html="$t('home.features.highlights.' + h.id + '.description')"></p>
						</div>
					</div>
				</div>
				<span class="featureListEnd grain"></span>
			</section>

			<section class="more" data-nav="features">
				<div class="wrapper">
					<i18n-t scope="global" keypath="home.more.title" tag="h2" class="sectionTitle">
						<template #accent>
							<span class="accent">{{ $t("home.more.title_accent") }}</span>
						</template>
					</i18n-t>
					<div class="moreColumns">
						<div v-for="cat in moreList" :key="cat.id" class="moreColumn">
							<Icon :name="cat.icon" class="moreIcon" />
							<h3 class="sectionTitle">{{ cat.title }}</h3>
							<ul class="pills">
								<li v-for="item in cat.items" :key="item" class="grain">
									{{ item }}
								</li>
							</ul>
						</div>
					</div>
				</div>
			</section>

			<section id="overlays" class="overlays" data-nav="overlays">
				<div class="wrapper">
					<i18n-t
						scope="global"
						keypath="home.overlays.title"
						tag="h2"
						class="sectionTitle"
					>
						<template #accent>
							<span class="accent">{{ $t("home.overlays.title_accent") }}</span>
						</template>
					</i18n-t>
					<p class="sectionSubtitle">{{ $t("home.overlays.subtitle") }}</p>

					<HomeOverlaysPreview class="streamScreen" />

					<ul class="pills overlayList">
						<li v-for="item in overlayList" :key="item.icon" class="grain">
							<Icon :name="item.icon" />{{ item.label }}
						</li>
					</ul>
				</div>
			</section>

			<section id="integrations" class="integrations" data-nav="integrations">
				<div class="wrapper">
					<i18n-t
						scope="global"
						keypath="home.integrations.title"
						tag="h2"
						class="sectionTitle"
					>
						<template #accent>
							<span class="accent">{{ $t("home.integrations.title_accent") }}</span>
						</template>
					</i18n-t>
					<p class="sectionSubtitle">{{ $t("home.integrations.subtitle") }}</p>
					<ul class="pills integrationList">
						<li v-for="item in integrations" :key="item.icon" class="grain">
							<Icon :name="item.icon" />{{ item.label }}
						</li>
						<li class="andMore">{{ $t("home.integrations.more") }}</li>
					</ul>
				</div>
			</section>

			<section id="premium" class="premium" data-nav="premium">
				<div class="wrapper">
					<i18n-t
						scope="global"
						keypath="home.premium.title"
						tag="h2"
						class="sectionTitle"
					>
						<template #accent>
							<span class="accent">{{ $t("home.premium.title_accent") }}</span>
						</template>
					</i18n-t>
					<p class="sectionSubtitle">{{ $t("home.premium.subtitle") }}</p>
					<button
						type="button"
						class="premiumBt bigButton"
						aria-controls="premiumTable"
						:aria-expanded="showPremiumTable"
						@click="showPremiumTable = !showPremiumTable"
					>
						<Icon name="premium" />
						<span>{{
							$t(showPremiumTable ? "home.premium.hideBt" : "home.premium.showBt")
						}}</span>
					</button>
					<Transition name="unfold">
						<div v-if="showPremiumTable" id="premiumTable" class="premiumTable">
							<div class="clip">
								<SponsorTable expand noLinks />
							</div>
						</div>
					</Transition>
				</div>
			</section>

			<section id="faq" class="faq" data-nav="faq">
				<div class="wrapper faqInner">
					<h2 class="sectionTitle">{{ t("home.faq.title") }}</h2>
					<div class="faqList">
						<ToggleBlock
							v-for="item in faqItems"
							:key="item.q"
							:title="item.q"
							:open="false"
							:icons="item.i.split(',')"
							medium
						>
							<p class="faqAnswer" v-html="item.a"></p>
						</ToggleBlock>
					</div>
					<a class="faqDiscord" :href="Config.instance.DISCORD_URL" target="_blank">
						<Icon name="discord" />{{ $t("home.faq.discord")
						}}<span class="srOnly"> ({{ $t("global.opens_new_tab") }})</span>
					</a>
				</div>
			</section>

			<section class="cta" data-nav="">
				<div class="wrapper">
					<div class="ctaCard grain">
						<div class="floatingLetters" aria-hidden="true">
							<span
								v-for="(l, i) in ctaLetters"
								:key="i"
								class="letter"
								:style="l.style"
							>
								<img
									class="drift"
									alt=""
									:src="$asset('img/homepage/letters/' + l.char + '.svg')"
									:style="l.driftStyle"
								/>
							</span>
						</div>
						<div class="ctaContent">
							<h2 class="sectionTitle">{{ $t("home.cta.title") }}</h2>
							<p>{{ $t("home.cta.description") }}</p>
							<button
								type="button"
								class="loginBt bigButton"
								@click="showLogin = true"
							>
								<Icon name="twitch" class="twitchIcon" />
								<span>{{ $t("home.hero.loginBt") }}</span>
							</button>
						</div>
					</div>
				</div>
			</section>

			<footer class="footer">
				<div class="wrapper">
					<p class="madeBy">
						<span>{{ $t("home.info") + " " }}</span>
						<a href="https://www.durss.ninja" target="_blank"
							>Durss<span class="srOnly"> ({{ $t("global.opens_new_tab") }})</span></a
						>
					</p>
					<nav class="footerLinks" :aria-label="$t('home.footer.nav_label')">
						<a href="https://github.com/Durss/Twitchat" target="_blank"
							>GitHub<span class="srOnly">
								({{ $t("global.opens_new_tab") }})</span
							></a
						>
						<a :href="Config.instance.DISCORD_URL" target="_blank"
							>Discord<span class="srOnly">
								({{ $t("global.opens_new_tab") }})</span
							></a
						>
						<a :href="Config.instance.YOUTUBE_URL" target="_blank"
							>YouTube<span class="srOnly">
								({{ $t("global.opens_new_tab") }})</span
							></a
						>
						<a href="https://apps.elgato.com/plugins/fr.twitchat" target="_blank"
							>{{ $t("home.hero.streamdeckBt")
							}}<span class="srOnly"> ({{ $t("global.opens_new_tab") }})</span></a
						>
						<a :href="$router.resolve({ name: 'privacypolicy' }).href" target="_blank"
							>{{ $t("global.privacy")
							}}<span class="srOnly"> ({{ $t("global.opens_new_tab") }})</span></a
						>
						<a :href="$router.resolve({ name: 'termsofuse' }).href" target="_blank"
							>{{ $t("global.terms")
							}}<span class="srOnly"> ({{ $t("global.opens_new_tab") }})</span></a
						>
					</nav>
					<p class="note" v-html="$t('home.footer.disclaimer')"></p>
				</div>
			</footer>
		</div>

		<Login v-show="showLogin" :show="showLogin" @close="showLogin = false" />
	</div>
</template>

<script setup lang="ts">
import HomeChatPreview from "@/components/home/HomeChatPreview.vue";
import HomeOverlaysPreview from "@/components/home/HomeOverlaysPreview.vue";
import SponsorTable from "@/components/premium/SponsorTable.vue";
import ThemeSelector from "@/components/ThemeSelector.vue";
import ToggleBlock from "@/components/ToggleBlock.vue";
import StoreProxy from "@/store/StoreProxy";
import Config from "@/utils/Config";
import Utils from "@/utils/Utils";
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";
import Login from "./Login.vue";

const { t, tm, availableLocales } = useI18n();
const route = useRoute();

const rootEl = useTemplateRef("rootEl");
const topBarEl = useTemplateRef("topBarEl");

const showLogin = ref(false);
const showBurgerMenu = ref(false);
const showPremiumTable = ref(false);
const previewTwoColumns = ref(false);
const scrolled = ref(false);
const activeSection = ref("");
//Videos don't start on their own when the user asks for reduced motion
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
//Playing state of each feature video, used by its play/pause button
const videoPlaying = ref<Record<string, boolean>>({});

const faqItems = computed(() => tm("home.faq.items") as { q: string; i: string; a: string }[]);
const pageLetters = buildLetters(50, 0.03, 0.08, 2, 7.5);
const ctaLetters = buildLetters(4, 0.12, 0.09, 4, 5.5);
const visibleSections = new Map<Element, string>();
let scrollHolder: HTMLElement | null = null;
let navObserver: IntersectionObserver | null = null;

const navItems = [
	{ id: "features", label: "home.nav.features" },
	{ id: "overlays", label: "home.nav.overlays" },
	{ id: "integrations", label: "home.nav.integrations" },
	{ id: "premium", label: "home.nav.premium" },
	{ id: "faq", label: "home.nav.faq" },
];

const highlights = [
	{ id: "antispam", icon: "merge", image: "merge_messages.gif", width: 800, height: 530 },
	{ id: "youtube", icon: "youtube", image: "youtube_messages.png", width: 665, height: 683 },
	{ id: "badges", icon: "badge", image: "custom_badges_name.gif", width: 506, height: 324 },
	{ id: "many_replies", icon: "reply_many", video: "many_replies.webm", width: 910, height: 888 },
	{ id: "goxlr", icon: "goxlr", image: "goxlr.png", width: 754, height: 586 },
	{ id: "alert", icon: "alert", video: "alert.webm", width: 910, height: 888 },
	{ id: "shoutout", icon: "shoutout", image: "shoutout_queue.png", width: 910, height: 888 },
	{ id: "triggers", icon: "broadcast", image: "triggers.png", width: 755, height: 734 },
];

const moreCategories = [
	{ id: "comfort", icon: "whispers" },
	{ id: "moderation", icon: "shield" },
	{ id: "engagement", icon: "ticket" },
	{ id: "automation", icon: "broadcast" },
];

const overlayItems = [
	{ icon: "dice", terms: "overlay.raffle.search_terms" },
	{ icon: "bingo", terms: "overlay.bingo_grid.search_terms" },
	{ icon: "poll", terms: "overlay.polls.search_terms" },
	{ icon: "prediction", terms: "overlay.predictions.search_terms" },
	{ icon: "chatPoll", terms: "overlay.chatPoll.search_terms" },
	{ icon: "quiz", terms: "overlay.quiz.search_terms" },
	{ icon: "count", terms: "overlay.counters.search_terms" },
	{ icon: "timer", terms: "overlay.timer.search_terms" },
	{ icon: "credits", terms: "overlay.credits.search_terms" },
	{ icon: "highlight", terms: "overlay.highlight.search_terms" },
	{ icon: "music", terms: "overlay.music_common.search_terms" },
	{ icon: "goal", terms: "donation_goals.search_terms" },
	{ icon: "train", terms: "overlay.customTrain.search_terms" },
	{ icon: "bits", terms: "overlay.bitswall.search_terms" },
	{ icon: "ad", terms: "overlay.adBreak.search_terms" },
	{ icon: "font", terms: "overlay.animatedText.search_terms" },
	{ icon: "label", terms: "overlay.labels.search_terms" },
	{ icon: "distort", terms: "overlay.heatDistort.search_terms" },
	{ icon: "click", terms: "overlay.clickableareas.search_terms" },
];

const integrations = [
	{ icon: "obs", label: "OBS" },
	{ icon: "meldStudio", label: "Meld Studio" },
	{ icon: "streamerbot", label: "Streamer.bot" },
	{ icon: "mixitup", label: "Mix It Up" },
	{ icon: "sammi", label: "SAMMI" },
	{ icon: "elgato", label: "Stream Deck™" },
	{ icon: "bluesky", label: "Bluesky" },
	{ icon: "goxlr", label: "GoXLR" },
	{ icon: "voicemod", label: "Voicemod" },
	{ icon: "spotify", label: "Spotify" },
	{ icon: "youtube", label: "YouTube" },
	{ icon: "tiktok", label: "TikTok" },
	{ icon: "discord", label: "Discord" },
	{ icon: "streamlabs", label: "Streamlabs" },
	{ icon: "streamlabs", label: "Streamlabs Charity" },
	{ icon: "streamelements", label: "StreamElements" },
	{ icon: "kofi", label: "Ko-fi" },
	{ icon: "patreon", label: "Patreon" },
	{ icon: "tipeee", label: "Tipeee" },
	{ icon: "tiltify", label: "Tiltify" },
	{ icon: "lumia", label: "Lumia Stream" },
	{ icon: "elevenlabs", label: "ElevenLabs" },
	{ icon: "streamloots", label: "Streammloots" },
];

const enabledLocales = computed((): string[] => {
	return availableLocales.filter((v) => {
		let root: any = StoreProxy.i18n.getLocaleMessage(v);
		if (!root.global) return false;
		return root.global.lang_enabled;
	});
});

const moreList = computed(() => {
	const cats = tm("home.more.categories") as Record<string, { title: string; items: string[] }>;
	return moreCategories.map((c) => ({
		...c,
		title: cats[c.id]?.title ?? "",
		items: (cats[c.id]?.items ?? []).map((item, index) =>
			t(`home.more.categories.${c.id}.items[${index}]`),
		),
	}));
});

const overlayList = computed(() =>
	overlayItems.map((o) => {
		const label = (tm(o.terms) as string[])[0] ?? "";
		return { icon: o.icon, label };
	}),
);

/**
 * Builds letters randomly placed in the background
 */
function buildLetters(
	count: number,
	opacityMin: number,
	opacityRange: number,
	sizeMin: number,
	sizeRange: number,
) {
	const chars = "twitchat".split("");
	const res: {
		char: string;
		style: Record<string, string>;
		driftStyle: Record<string, string>;
	}[] = [];
	for (let i = 0; i < count; i++) {
		// Spread vertically
		const top = ((i + Math.random()) / count) * 100;
		res.push({
			char: Utils.pickRand(chars)!,
			style: {
				top: top.toFixed(1) + "%",
				left: (Math.random() * 95).toFixed(1) + "%",
				transform: `rotate(${Math.round(Math.random() * 360)}deg)`,
				opacity: (opacityMin + Math.random() * opacityRange).toFixed(3),
			},
			driftStyle: {
				height: (sizeMin + Math.random() * sizeRange).toFixed(2) + "em",
				animationDuration: Math.round(13 + Math.random() * 13) + "s",
				animationDelay: -Math.round(Math.random() * 24) + "s",
			},
		});
	}
	return res;
}

function scrollToSection(id: string): void {
	showBurgerMenu.value = false;
	const target = id == "top" ? rootEl.value : rootEl.value?.querySelector<HTMLElement>("#" + id);
	if (!target) return;
	target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
}

/**
 * Plays or pauses the video next to the clicked button
 */
function toggleVideo(event: MouseEvent): void {
	const video = (event.currentTarget as HTMLElement).parentElement?.querySelector("video");
	if (!video) return;
	if (video.paused) video.play().catch(() => {});
	else video.pause();
}

function onSectionIntersect(entries: IntersectionObserverEntry[]): void {
	for (const e of entries) {
		if (e.isIntersecting) {
			visibleSections.set(e.target, (e.target as HTMLElement).dataset["nav"] ?? "");
		} else {
			visibleSections.delete(e.target);
		}
	}
	const first = visibleSections.values().next();
	activeSection.value = first.done ? "" : first.value;
}

function openLogin(): void {
	showBurgerMenu.value = false;
	showLogin.value = true;
}

/**
 * Closes burger menu when clicking outside
 */
function onClickDocument(e: MouseEvent): void {
	if (!e.composedPath().includes(topBarEl.value!)) showBurgerMenu.value = false;
}

/**
 * Transforms header when page is scrolled
 */
function onScroll(): void {
	scrolled.value = scrollHolder!.scrollTop > 10;
}

onMounted(() => {
	if (route.name == "login" || route.name == "oauth") {
		showLogin.value = true;
	}

	// Compact header with logo + login button as soon as the page is scrolled
	scrollHolder = rootEl.value!.parentElement!;
	scrollHolder.addEventListener("scroll", onScroll, { passive: true });
	onScroll();

	document.addEventListener("click", onClickDocument);

	// Highlight the nav link of the section crossing the upper part of the screen
	navObserver = new IntersectionObserver(onSectionIntersect, {
		root: scrollHolder,
		rootMargin: "-30% 0px -60% 0px",
	});
	rootEl.value
		?.querySelectorAll<HTMLElement>("[data-nav]")
		.forEach((el) => navObserver!.observe(el));
});

onBeforeUnmount(() => {
	scrollHolder?.removeEventListener("scroll", onScroll);
	document.removeEventListener("click", onClickDocument);
	navObserver?.disconnect();
	visibleSections.clear();
});
</script>

<style lang="less">
// Light theme overrides (not scoped so body.light can be matched)
body.light .home {
	--home-shadow: rgba(0, 0, 0, 0.25);
	background-image: url("../assets/img/homepage/grain_dark.png");

	.grain {
		background-image: url("../assets/img/homepage/grain_dark.png");
	}
}
</style>

<style scoped lang="less">
.home {
	--home-text-dim: color-mix(in srgb, var(--color-text) 80%, var(--background-color-primary));
	--home-shadow: rgba(0, 0, 0, 0.75);

	position: relative;
	min-height: 100%;
	// "clip" instead of "hidden" so the sticky header keeps working
	overflow: clip;
	color: var(--color-text);
	background-color: var(--background-color-primary);
	background-image: url("../assets/img/homepage/grain.png");
	font-size: 1rem;
	line-height: 1.5;

	.grain {
		background-image: url("../assets/img/homepage/grain.png");
		background-repeat: repeat;
	}

	.wrapper {
		width: 100%;
		max-width: 75em;
		margin: 0 auto;
		padding-left: 2em;
		padding-right: 2em;
	}

	.accent {
		color: var(--color-secondary);
	}

	a:focus-visible,
	button:focus-visible,
	select:focus-visible {
		outline: 0.2em solid var(--color-secondary);
		outline-offset: 0.2em;
	}

	.bigButton {
		box-shadow: 0.25em 0.25em 0 var(--home-shadow);
		transition:
			transform 0.15s,
			box-shadow 0.15s;
		&:hover {
			transform: translate(-0.1em, -0.1em);
			box-shadow: 0.5em 0.5em 0 var(--home-shadow);
		}
	}

	.floatingLetters {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		overflow-anchor: none;
		.letter {
			position: absolute;
		}
		.drift {
			display: block;
			width: auto;
			animation: drift 16s ease-in-out infinite alternate;
		}
	}

	.page {
		position: relative;
	}

	.srOnly {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	section[data-nav] {
		scroll-margin-top: 4.5em;
	}

	.sectionTitle {
		margin: 0;
		font-size: 2.875rem;
		line-height: 1.1;
		text-wrap: balance;
		font-weight: 800;
		letter-spacing: -0.025em;
	}

	.sectionSubtitle {
		margin: 0.8em auto 0;
		max-width: 32em;
		color: var(--home-text-dim);
		font-size: 1.125rem;
	}

	.pills {
		margin: 0;
		padding: 0;
		list-style: none;
		li {
			display: flex;
			align-items: center;
			gap: 0.5em;
			border-radius: 99em;
			background-color: var(--background-color-secondary);
			box-shadow: 0.1em 0.2em 0 var(--home-shadow);
			white-space: pre-line;
			text-wrap: nowrap;
			.icon {
				height: 1em;
				width: 1em;
				flex-shrink: 0;
			}
		}
		li:nth-child(3n + 1) {
			transform: rotate(-1.5deg);
		}
		li:nth-child(3n + 2) {
			transform: rotate(1.2deg);
		}
	}

	.loginBt {
		display: inline-flex;
		align-items: center;
		gap: 0.5em;
		height: 3em;
		padding: 0 1.5em;
		border: none;
		border-radius: 99em;
		background-color: #ffffff;
		color: #18181b;
		font: inherit;
		font-weight: 900;
		font-size: 1.25rem;
		cursor: pointer;
		.twitchIcon {
			height: 1.2em;
			color: var(--color-twitch);
		}
	}

	.topBar {
		position: sticky;
		top: 0;
		z-index: 10;
		transition:
			background-color 0.2s,
			box-shadow 0.2s;

		& > .wrapper {
			display: flex;
			align-items: center;
			gap: 1.5em;
			height: 5em;
			transition: height 0.2s;
		}

		.topLogo {
			display: flex;
			flex-shrink: 0;
			max-width: 0;
			margin-right: -1.5em;
			opacity: 0;
			visibility: hidden;
			filter: drop-shadow(0 0.2em 0.5em rgba(0, 0, 0, 0.4));
			transition:
				max-width 0.2s,
				margin-right 0.2s,
				opacity 0.2s,
				visibility 0.2s;
			img {
				display: block;
				width: 7.5em;
				height: auto;
			}
		}

		.navLinks {
			display: flex;
			align-items: center;
			gap: 0.25em;
			margin-left: -0.75em;
			a {
				display: flex;
				align-items: center;
				height: 2.5em;
				padding: 0 0.8em;
				border-radius: 0.75em;
				color: var(--home-text-dim);
				text-decoration: none;
				font-weight: 600;
				font-size: 0.9rem;
				transition:
					background-color 0.15s,
					color 0.15s;
				&:hover,
				&.active {
					background-color: var(--color-secondary);
					color: #ffffff;
				}
			}
		}

		.topMenu {
			display: flex;
			flex: 1;
			align-items: center;
			gap: 1.5em;
		}

		.topSettings {
			display: flex;
			align-items: center;
			gap: 0.5em;
			margin-left: auto;
		}

		.burgerBt {
			display: none;
			flex-shrink: 0;
			align-items: center;
			justify-content: center;
			width: 2.75em;
			height: 2.75em;
			padding: 0;
			border: none;
			border-radius: 0.75em;
			background-color: transparent;
			color: var(--color-text);
			font: inherit;
			cursor: pointer;
			transition: background-color 0.15s;
			&:hover {
				background-color: var(--background-color-fader);
			}
			// 3 bars turning into a cross when the menu is open
			.bars,
			.bars::before,
			.bars::after {
				display: block;
				width: 1.5em;
				height: 0.2em;
				border-radius: 0.1em;
				background-color: currentColor;
				transition:
					transform 0.2s,
					background-color 0.2s;
			}
			.bars {
				position: relative;
				&::before,
				&::after {
					content: "";
					position: absolute;
					left: 0;
				}
				&::before {
					transform: translateY(-0.45em);
				}
				&::after {
					transform: translateY(0.45em);
				}
			}
			&[aria-expanded="true"] .bars {
				background-color: transparent;
				&::before,
				&::after {
					background-color: var(--color-text);
				}
				&::before {
					transform: rotate(45deg);
				}
				&::after {
					transform: rotate(-45deg);
				}
			}
		}

		.lang {
			position: relative;
			display: flex;
			align-items: center;
			select {
				appearance: none;
				height: 3em;
				padding: 0 2.5em 0 0.9em;
				border: none;
				border-radius: 99em;
				background-color: transparent;
				color: var(--color-text);
				font: inherit;
				font-size: 0.9rem;
				font-weight: 600;
				cursor: pointer;
				transition: background-color 0.15s;
				&:hover {
					background-color: var(--background-color-fader);
				}
				option {
					color: initial;
				}
			}
			.chevron {
				position: absolute;
				right: 0.9em;
				height: 0.5em;
				pointer-events: none;
				color: var(--home-text-dim);
			}
		}

		.themeSelector {
			padding: 0;
			background-color: transparent;
			box-shadow: none;
		}

		.headerLoginBt {
			display: none;
			align-items: center;
			gap: 0.5em;
			height: 3em;
			margin-left: -0.5em;
			padding: 0 1.25em;
			border: none;
			border-radius: 99em;
			background-color: #ffffff;
			color: #18181b;
			font: inherit;
			font-weight: 800;
			font-size: 0.9rem;
			cursor: pointer;
			.twitchIcon {
				height: 1em;
				color: var(--color-twitch);
			}
		}

		&.scrolled {
			background-color: var(--background-color-primary);
			background-image: url("../assets/img/homepage/grain.png");
			box-shadow: 0 0.25em 0 var(--home-shadow);
			.topBar > .wrapper {
				height: 4.5em;
			}
			.topLogo {
				max-width: 7.5em;
				margin-right: 0.25em;
				opacity: 1;
				visibility: visible;
			}
			.headerLoginBt {
				display: flex;
			}
		}
	}

	.hero {
		padding-top: 1em;
		text-align: center;

		.wrapper {
			display: flex;
			flex-direction: column;
			align-items: center;
		}

		.heroLogo {
			width: 29em;
			max-width: 100%;
			height: auto;
			filter: drop-shadow(0 0.75em 1.25em rgba(0, 0, 0, 0.5));
		}

		.title {
			margin: 0.75em 0 0;
			max-width: 19.5em;
			font-size: 3rem;
			line-height: 1.1;
			text-wrap: balance;
		}

		.heroQuote {
			margin: 2em 0 0;
			max-width: 50%;
			position: relative;
			color: var(--color-text);
			border-radius: 0.75em;
			font-size: 1.1875rem;
			font-style: italic;
			line-height: 1.4;
			text-wrap: balance;

			&::before {
				content: "\201C";
				position: absolute;
				top: -0.25em;
				left: -0.1em;
				color: var(--color-secondary);
				font-size: 4em;
				font-style: normal;
				font-weight: 800;
				line-height: 1;
			}

			figcaption {
				margin-top: 0.5em;
				opacity: 0.65;
				position: relative;
				right: 0;
				left: auto;
				margin-left: auto;
				text-align: right;
				font-size: 0.9rem;
				font-style: italic;
			}

			// Using this trick to make sure author and quote symbols are properly
			// aligned with the actual text no matter its wrapping.
			.quoteText {
				anchor-name: --heroQuoteText;
			}
			@supports (anchor-name: --xxx) {
				padding-bottom: 1.5em;
				blockquote {
					margin: 0 2em;
				}
				&::before {
					position-anchor: --heroQuoteText;
					top: calc(anchor(top) - 0.25em);
					left: auto;
					right: anchor(left);
				}
				figcaption {
					position: absolute;
					position-anchor: --heroQuoteText;
					top: calc(anchor(bottom) + 0.25em);
					right: anchor(right);
					margin: 0;
					white-space: nowrap;
				}
			}
		}

		.loginBt {
			margin-top: 1.5em;
		}

		.socials {
			display: flex;
			flex-wrap: wrap;
			justify-content: center;
			gap: 0.75em;
			margin-top: 2em;
			.social {
				display: flex;
				align-items: center;
				gap: 0.5em;
				height: 3em;
				padding: 0 1.2em 0 0.9em;
				border-radius: 99em;
				color: #ffffff;
				text-decoration: none;
				font-weight: 700;
				font-size: 0.9rem;
				.icon {
					height: 1.2em;
				}
				&.discord {
					background-color: #5865f2;
				}
				&.elgato {
					background-color: #1c40ff;
				}
				&.youtube {
					background-color: #d40000;
				}
			}
		}
	}

	.preview {
		position: relative;
		max-width: 34em;
		margin: 4em auto 0;
		padding: 0 1em;
		transition: max-width 0.3s;

		&.twoColumns {
			max-width: max(34em, min(56em, 100vw - 28em));
		}

		.previewShadow {
			display: block;
			width: 120%;
			height: 4.5em;
			margin: -0.5em 0 0 -10%;
			opacity: 0.9;
		}
	}

	.features {
		padding-top: 4em;
		text-align: center;

		.wrapper {
			display: flex;
			flex-direction: column;
			gap: 4.5em;
			max-width: 70em;
			margin-top: 3.5em;
			padding-top: 1.5em;
			padding-bottom: 1.5em;
			// Vertical line going through the icons
			background: linear-gradient(var(--color-text), var(--color-text)) no-repeat center top /
				0.1em 100%;
		}

		.featureListEnd {
			display: block;
			width: 2em;
			height: 2em;
			margin: 0 auto;
			border-radius: 50%;
			background-color: var(--color-text);
			border: 0.5em solid var(--background-color-primary);
		}

		.row {
			display: flex;
			align-items: center;
			&.flip {
				flex-direction: row-reverse;
				.text {
					align-items: flex-end;
					text-align: right;
					text-wrap: balance;
				}
				.tilt {
					transform: perspective(62.5em) rotateY(-12deg) scale(0.94);
				}
			}
			&:hover .tilt {
				transform: perspective(62.5em) rotateY(0deg) scale(1);
			}
		}

		.media,
		.text {
			flex: 1 1 0;
			min-width: 0;
			display: flex;
		}

		.media {
			justify-content: center;
		}

		.text {
			flex-direction: column;
			align-items: flex-start;
			text-align: left;
			h3 {
				margin: 0 0 0.5em;
				font-size: 2rem;
				line-height: 1.15;
			}
			p {
				margin: 0;
				max-width: 22em;
				color: var(--home-text-dim);
				font-size: 1.125rem;
				line-height: 1.55;
				white-space: pre-line;
				:deep(mark) {
					padding: 0 0.2em;
					border-radius: 0.25em;
					background-color: var(--color-secondary);
					color: #ffffff;
					font-weight: inherit;
					box-decoration-break: clone;
					-webkit-box-decoration-break: clone;
				}
				:deep(a) {
					color: var(--color-secondary);
				}
			}
		}

		.dot {
			flex: 0 0 9.5em;
			display: flex;
			justify-content: center;
			.dot {
				display: flex;
				padding: 1.2em;
				border-radius: 50%;
				background-color: var(--background-color-primary);
				color: var(--color-text);
				.icon {
					display: flex;
					align-items: center;
					justify-content: center;
					width: 4em;
					height: 4em;
				}
			}
		}

		.tilt {
			transform: perspective(62.5em) rotateY(12deg) scale(0.94);
			transition: transform 0.5s;
		}

		.innerMedia {
			position: relative;
			width: 100%;
			max-width: 24em;
			overflow: hidden;
			border-radius: 0.9em;
			background-color: #2b2b31;
			box-shadow: 0.5em 0.5em 0 var(--home-shadow);
			img,
			video {
				display: block;
				width: 100%;
				height: auto;
			}
		}

		.videoBt {
			position: absolute;
			right: 0.6em;
			bottom: 0.6em;
			display: flex;
			width: 2.5em;
			height: 2.5em;
			padding: 0.65em;
			border: none;
			border-radius: 50%;
			background-color: rgba(0, 0, 0, 0.6);
			cursor: pointer;
			.icon {
				width: 100%;
				height: 100%;
			}
		}

		.triggersShot {
			display: block;
			width: 100%;
			max-width: 20.5em;
			height: auto;
		}
	}

	.more {
		padding: 4.5em 0 2.5em;
		text-align: center;

		.sectionTitle {
			margin-bottom: 1em;
		}

		.moreColumns {
			display: flex;
			flex-wrap: wrap;
			justify-content: center;
			gap: 2.5em 2em;
			text-align: left;
		}

		.moreColumn {
			flex: 1 1 12em;
			max-width: 15em;
			.moreIcon {
				display: flex;
				height: 2.5em;
				margin-bottom: 0.75em;
			}
			h3 {
				margin: 0 0 0.75em;
				font-size: 1.375rem;
			}
		}

		.pills {
			display: flex;
			flex-direction: column;
			align-items: flex-start;
			gap: 0.5em;
			font-size: 0.875rem;
			li {
				padding: 0.5em 1em;
			}
		}
	}

	.overlays {
		padding: 4.5em 0 2.5em;
		text-align: center;

		.streamScreen {
			max-width: 56.5em;
			margin: 3em auto 0;
		}

		.overlayList {
			display: flex;
			flex-wrap: wrap;
			justify-content: center;
			gap: 0.75em;
			max-width: 70em;
			margin: 3em auto 0;
			font-size: 0.875rem;
			li {
				padding: 0.5em 1em;
				text-transform: capitalize;
			}
		}
	}

	.integrations {
		padding: 4.5em 0 2.5em;
		text-align: center;

		.integrationList {
			display: flex;
			flex-wrap: wrap;
			justify-content: center;
			gap: 0.9em;
			max-width: 66.5em;
			margin: 2.5em auto 0;
			font-size: 0.9rem;
			font-weight: 600;
			li {
				gap: 0.75em;
				height: 3.5em;
				padding: 0 1.2em 0 0.9em;
				box-shadow: 0.2em 0.25em 0 var(--home-shadow);
				.icon {
					height: 1.5em;
					width: 1.5em;
				}
			}
			.andMore {
				padding: 0 1.2em;
				border: 0.2em dashed var(--splitter-color);
				background-color: transparent;
				box-shadow: none;
				color: var(--home-text-dim);
			}
		}
	}

	.premium {
		padding: 4.5em 0 2.5em;
		text-align: center;

		.accent {
			color: var(--color-premium);
		}

		.premiumBt {
			display: inline-flex;
			align-items: center;
			gap: 0.5em;
			height: 3em;
			margin-top: 1.5em;
			padding: 0 1.5em;
			border: none;
			border-radius: 99em;
			background-color: var(--color-premium);
			color: #ffffff;
			font: inherit;
			font-weight: 800;
			font-size: 1.125rem;
			cursor: pointer;
			.icon {
				height: 1.2em;
			}
		}

		.premiumTable {
			display: grid;
			grid-template-rows: 1fr;
			max-width: 51.5em;
			margin: 0 auto;
			.clip {
				min-height: 0;
				min-width: 0;
				overflow: hidden;
			}
			.sponsortable {
				margin-top: 2em;
			}
		}

		.unfold-enter-active,
		.unfold-leave-active {
			transition: grid-template-rows 0.35s ease-in-out;
		}
		.unfold-enter-from,
		.unfold-leave-to {
			grid-template-rows: 0fr;
		}
	}

	.faq {
		padding: 4.5em 0 2.5em;
		text-align: center;

		.faqInner {
			max-width: 51.5em;
		}

		.faqList {
			display: flex;
			flex-direction: column;
			gap: 0.75em;
			margin-top: 2.5em;
			text-align: left;
			:deep(.toggleblock .header .titleText) {
				font-size: 1.125rem;
				padding: 0.25em 0;
			}
		}

		.faqAnswer {
			margin: 0;
			padding: 0.25em 0.5em;
			font-size: 1rem;
			line-height: 1.55;
			white-space: pre-line;
			:deep(a) {
				color: var(--color-secondary);
			}
		}

		.faqDiscord {
			display: inline-flex;
			align-items: center;
			gap: 0.5em;
			margin-top: 1.5em;
			color: var(--home-text-dim);
			font-weight: 600;
			text-decoration: none;
			.icon {
				height: 1em;
			}
			&:hover {
				color: var(--color-text);
			}
		}
	}

	.cta {
		padding: 3.5em 0 4.5em;

		.ctaCard {
			position: relative;
			overflow: hidden;
			padding: 4em 2em;
			border-radius: 2em;
			background-color: var(--color-primary);
			color: #ffffff;
			text-align: center;
			box-shadow: 0.5em 0.75em 0 var(--home-shadow);
		}

		.ctaContent {
			position: relative;
			h2 {
				margin: 0;
				font-size: 3.125rem;
				line-height: 1.05;
				text-wrap: balance;
			}
			p {
				margin: 0.9em auto 0;
				max-width: 29em;
				font-size: 1.125rem;
				color: #e6fff7;
			}
			.loginBt {
				margin-top: 1.5em;
			}
		}
	}

	.footer {
		padding: 0.5em 0 4em;
		text-align: center;
		font-size: 0.875rem;

		.wrapper {
			display: flex;
			flex-direction: column;
			align-items: center;
			gap: 1.2em;
		}

		p {
			margin: 0;
		}

		a {
			color: var(--home-text-dim);
			text-decoration: none;
			&:hover {
				color: var(--color-text);
			}
		}

		.madeBy {
			color: var(--home-text-dim);
			font-style: italic;
			a {
				font-weight: bold;
			}
		}

		.footerLinks {
			display: flex;
			flex-wrap: wrap;
			justify-content: center;
			gap: 0.5em 1.5em;
		}

		.note {
			color: var(--home-text-dim);
			font-size: 0.8125rem;
			font-style: italic;
			:deep(a) {
				color: inherit;
				text-decoration: underline;
			}
		}
	}
}

@keyframes drift {
	from {
		transform: translateY(0) rotate(0deg);
	}
	to {
		transform: translateY(-4.5em) rotate(30deg);
	}
}

@media (prefers-reduced-motion: reduce) {
	.home {
		.floatingLetters .drift {
			animation: none;
		}
		.bigButton,
		.preview,
		.features .tilt,
		.premium .premiumTable {
			transition: none;
		}
	}
}

@media only screen and (max-width: 1080px) {
	.home .topBar {
		.burgerBt {
			display: flex;
			margin-left: auto;
		}

		.headerLoginBt {
			margin-left: auto;
		}

		&.scrolled .burgerBt {
			margin-left: -0.75em;
		}

		.topMenu {
			position: absolute;
			top: 100%;
			left: 0;
			right: 0;
			flex-direction: column;
			align-items: stretch;
			gap: 1em;
			max-height: calc(100vh - 5em);
			overflow-y: auto;
			padding: 1em 2em 1.5em;
			background-color: var(--background-color-primary);
			background-image: url("../assets/img/homepage/grain.png");
			box-shadow: 0 0.25em 0 var(--home-shadow);
			visibility: hidden;
			opacity: 0;
			transform: translateY(-0.5em);
			transition:
				opacity 0.2s,
				transform 0.2s,
				visibility 0.2s;
			@media (prefers-reduced-motion: reduce) {
				transition: none;
			}
			&.open {
				visibility: visible;
				opacity: 1;
				transform: none;
			}
		}

		.navLinks {
			flex-direction: column;
			align-items: stretch;
			margin: 0;
			a {
				height: 3em;
				font-size: 1.125rem;
			}
		}

		.topSettings {
			justify-content: space-between;
			margin: 0;
			padding-top: 1em;
			border-top: 1px solid var(--splitter-color);
		}
	}
}

@media only screen and (max-width: 960px) {
	.home {
		.hero {
			.title {
				font-size: 2.5rem;
			}
			.heroLogo {
				width: 21.5em;
			}

			.heroQuote {
				max-width: 100%;
			}
		}

		.features {
			.wrapper {
				background: none;
			}
			.row,
			.row.flip {
				flex-direction: column;
				gap: 2em;
				.text {
					align-items: center;
					text-align: center;
				}
				.tilt {
					transform: none;
				}
			}
			.dot {
				order: -1;
				flex-basis: auto;
			}
			.media {
				order: 2;
				width: 100%;
			}
		}
	}
}

@media only screen and (max-width: 560px) {
	.home {
		.wrapper {
			padding-left: 1em;
			padding-right: 1em;
		}

		.topBar {
			& > .wrapper {
				gap: 0.5em;
			}
			.topMenu {
				padding-left: 1em;
				padding-right: 1em;
			}
			.topLogo img {
				width: 6em;
			}
			.headerLoginBt {
				padding: 0 1em;
			}
			&.scrolled .burgerBt {
				margin-left: 0;
			}
		}

		.hero {
			.title {
				font-size: 2rem;
			}
			.heroLogo {
				width: 16.5em;
			}
		}

		.sectionTitle {
			font-size: 2.25rem;
		}

		.cta .ctaContent h2 {
			font-size: 2.25rem;
		}

		.cta {
			.ctaCard {
				padding: 2em 1em;
				border-radius: 1em;
			}
		}
	}
}
</style>
