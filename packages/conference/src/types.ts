export interface ConferenceConfig {
	id: string;
	name: string;
	appName: string;
	website: string;
	appUrl: string;
	aliases?: string[];
	dataUrl: string;
	dataPrefix: string;
	defaultYear: number;
	years: number[];
	timeZone: string;
	venue: string;
	city: string;
	editions: Record<string, { dates: string[] }>;
	schedule: { provider: "fosdem" | "json"; url: string };
	map?: { image: string; description: string; directions?: string };
	integrations: {
		roomStatus?: string;
		navigation?: string;
		stream?: string;
		chat?: string;
		subtitleHosts: string[];
		sentryWebDsn?: string;
		sentryBuildDsn?: string;
		sentryPushDsn?: string;
		pushServiceUrl?: string;
		vapidPublicKey?: string;
		turnstileSiteKey?: string;
		statusUrl?: string;
	};
	storage: { offlineDatabase: string; syncKey: string; playerKey: string };
}

export interface FringeEvent {
	name: string;
	url: string;
	location: string;
	starts: string;
	ends: string;
	cost?: string;
	registration?: string;
	contact?: string;
}

export interface TrackDetails {
	color?: string;
	calendarUrl?: string;
	url?: string;
	roomsByDay?: Record<string, string[]>;
}

export interface AnnouncedTrack extends TrackDetails {
	id: string;
	name: string;
	type: string;
}

export interface ConferenceDetails {
	calendarUrl?: string;
	fringe?: FringeEvent[];
	unscheduledTracks?: AnnouncedTrack[];
}

export interface RoomDetails {
	displayName?: string;
	capacity?: number;
	navigationUrl?: string;
	guid?: string;
}

export interface SpeakerDetails {
	textFormat?: "markdown";
	avatarUrl?: string;
	url?: string;
	calendarUrl?: string;
	guid?: string;
}

export interface EventDetails {
	textFormat?: "markdown";
	guid?: string;
	code?: string;
	startsAt?: string;
	logoUrl?: string;
	calendarUrl?: string;
	originUrl?: string;
	doNotRecord?: boolean;
	recordingLicense?: string;
	format?: string;
}
