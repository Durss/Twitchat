import { Event } from "@/events/EventDispatcher";

export default class VoicemodEvent extends Event {
	public static VOICE_CHANGE = "VOICE_CHANGE";
	public static VOICE_CHANGER_STATE = "VOICE_CHANGER_STATE";

	constructor(
		type: string,
		public voiceID?: string,
		public voiceName?: string,
		public voiceChangerEnabled?: boolean,
	) {
		super(type);
	}
}
