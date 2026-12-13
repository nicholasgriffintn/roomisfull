import type {
	ConferenceDetails,
	RoomDetails,
	TrackDetails,
	SpeakerDetails,
	EventDetails,
} from "@roomisfull/conference/types";

export interface XmlAttribute {
	_attributes: Record<string, string>;
	_text?: string;
}

export interface XmlPerson {
	_attributes: { id: string };
	_text: string;
}

export interface XmlPersonFull {
	_attributes: { id: string };
	name: { _text: string };
	slug: { _text: string };
	biography?: { _text: string };
	extended_biography?: { _text: string };
}

export interface XmlEvent extends XmlAttribute {
	_attributes: {
		guid: string;
		id: string;
	};
	title: { _text: string };
	type?: { _text?: string };
	track: { _text: string; _attributes?: { slug?: string } };
	persons?: { person: Array<XmlPerson> | XmlPerson };
	links?: { link: Array<XmlLink> | XmlLink };
	attachments?: { attachment: Array<XmlAttachment> | XmlAttachment };
	url?: { _text: string };
	language?: { _text: string };
	feedback_url?: { _text: string };
	start: { _text: string };
	duration: { _text: string };
	subtitle?: { _text: string };
	abstract?: { _text: string };
	description?: { _text: string };
}

export interface XmlLink extends XmlAttribute {
	_attributes: {
		href: string;
	};
}

export interface XmlAttachment extends XmlLink {
	_attributes: {
		href: string;
		type: string;
	};
}

export interface Conference extends ConferenceDetails {
	acronym?: string;
	title?: string;
	subtitle?: string;
	venue?: string;
	city?: string;
	start?: string;
	end?: string;
	days: string[];
	day_change?: string;
	timeslot_duration?: string;
	base_url?: string;
	time_zone_name?: string;
}

export interface BuildingStats {
	name: string;
	roomCount: number;
	trackCount: number;
	eventCount: number;
}

export interface Person extends SpeakerDetails {
	id: string;
	name: string;
	slug: string;
	biography?: string;
	extended_biography?: string;
}

export interface ProcessedEvent extends EventDetails {
	day: number;
	isLive: boolean;
	status: "canceled" | "amendment" | "running" | "unknown";
	type: string;
	track: string;
	trackKey: string;
	title: string;
	persons: string[];
	personIds?: string[];
	links: Link[];
	attachments: Attachment[];
	streams: Stream[];
	chat: string | null;
	room: string;
	url?: string;
	language?: string;
	feedbackUrl?: string;
	id: string;
	startTime: string;
	duration: string;
	subtitle?: string;
	abstract?: string;
	description?: string;
	isFeatured?: boolean;
}

export interface Link {
	href: string;
	title: string;
	type: string | null;
}

export interface Attachment {
	type: string;
	href: string;
	title: string;
}

export interface Stream {
	href: string;
	title: string;
	type: string;
}

export interface BuildDataResult {
	conference: Conference;
	types: Record<string, TypeInfo>;
	buildings: Record<string, BuildingStats>;
	days: Record<string, DayInfo>;
	rooms: Record<string, RoomInfo>;
	tracks: Record<string, TrackInfo>;
	events: Record<string, ProcessedEvent>;
	persons?: Record<string, Person>;
}

export interface TypeInfo {
	id: string;
	name: string;
	trackCount: number;
	eventCount: number;
	roomCount: number;
	buildingCount: number;
	rooms: string[];
	buildings: string[];
}

export interface DayInfo {
	date: string;
	start: string;
	end: string;
	id: number;
	name: string;
	eventCount: number;
	trackCount: number;
	roomCount: number;
	buildingCount: number;
	rooms: string[];
	buildings: string[];
	tracks: string[];
}

export interface RoomInfo extends RoomDetails {
	name: string;
	slug: string;
	buildingId: string | null;
	building: { id: string } | null;
	floor: string | null;
	eventCount: number;
}

export interface TrackInfo extends TrackDetails {
	id: string;
	name: string;
	type: string;
	room: string;
	day: number[];
	eventCount: number;
}

export type Room = {
	_attributes: { name: string; slug: string };
	event: XmlEvent | XmlEvent[];
};

export type Day = {
	_attributes: { index: number; date: string; start: string; end: string };
	room: Room[] | Room;
};
