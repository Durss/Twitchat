import DataStore from "@/store/DataStore";
import StoreProxy from "@/store/StoreProxy";
import { toast } from "@/utils/toast/toast";

/**
 * Tries to detect if the user enabled an auto translation feature in the browser or an extension.
 * This messes up viewers messages which people think twitchat is responsible for -_-...
 */
export default class PageTranslationWatcher {
	private static _instance: PageTranslationWatcher;

	private _documentLang: string = "";
	private _checkInterval: number = -1;

	constructor() {}

	/********************
	 * GETTER / SETTERS *
	 ********************/
	public static get instance(): PageTranslationWatcher {
		if (!PageTranslationWatcher._instance) {
			PageTranslationWatcher._instance = new PageTranslationWatcher();
		}
		return PageTranslationWatcher._instance;
	}

	/**
	 * Language the page is actually displayed in
	 */
	public set documentLang(value: string) {
		this._documentLang = value;
		document.documentElement.lang = value;
	}

	/******************
	 * PUBLIC METHODS *
	 ******************/
	public start(): void {
		if (this._checkInterval > -1) return;
		if (DataStore.get(DataStore.PAGE_TRANSLATION_WARNED)) return;

		// Polling rather than a MutationObserver as it would have to observe every
		// attribute change of the whole page to detect Edge
		let checksLeft = 5;
		this._checkInterval = window.setInterval(() => {
			checksLeft--;
			const translated = this.isTranslated();
			if (translated || checksLeft === 0) window.clearInterval(this._checkInterval);
			if (translated) this.warn();
		}, 10_000);
	}

	/*******************
	 * PRIVATE METHODS *
	 *******************/
	private isTranslated(): boolean {
		const html = document.documentElement;
		return (
			// Google Translate (Chrome and extensions)
			html.classList.contains("translated-ltr") ||
			html.classList.contains("translated-rtl") ||
			// Firefox replaces the lang by the one it translated the page to
			html.lang !== this._documentLang ||
			document.querySelector(
				"[_msttexthash], [data-vivaldi-translated], ya-tr-span, [x-bergamot-translated]",
			) !== null
		);
	}

	private warn(): void {
		toast(StoreProxy.i18n.t("error.page_translated"), {
			type: "warning",
			autoClose: false,
			// Only warn once per browser, translation may be intentional
			onClose: () => void DataStore.set(DataStore.PAGE_TRANSLATION_WARNED, true, false),
		});
	}
}
