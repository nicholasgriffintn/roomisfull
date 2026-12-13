import type { Attachment, Link, ProcessedEvent, XmlEvent } from "../../types";
import { slugify } from "../../utils/slugs";
import { constants } from "./constants";
import {
	getLinkType,
	getStatus,
	buildStreamInfo,
	buildChatInfo,
} from "./event";
import { asArray } from "../../utils/array";

const typeData = constants.TYPES;
const keynotesByYear = constants.KEYNOTES_BY_YEAR;

function get2012TrackType(name: string) {
	if (name === "Keynotes") {
		return "keynote";
	}

	if (name === "Lightning Talks") {
		return "lightningtalk";
	}

	if (name.endsWith(" Devroom")) {
		return "devroom";
	}

	if (name.endsWith(" Track")) {
		return "maintrack";
	}

	return "other";
}

function getType(event: XmlEvent, year: string) {
	if (year === "2012") {
		return get2012TrackType(event.track._text);
	}

	const type = event.type?._text;

	if (!type) {
		return null;
	}

	const trackSlug = event.track._attributes?.slug;

	if (trackSlug === "dev-random") {
		return "lightningtalk";
	}

	if (type === "lightning") {
		return "lightningtalk";
	}

	if (type === "lecture") {
		return "keynote";
	}

	return Object.hasOwn(typeData, type) ? type : "other";
}

function processPersons(persons: XmlEvent["persons"]): {
	names: string[];
	ids: string[];
} {
	if (!persons?.person) {
		return { names: [], ids: [] };
	}

	const personArray = asArray(persons.person);

	const names: string[] = [];
	const ids: string[] = [];

	for (const person of personArray) {
		const name = person._text || "";
		const id = person._attributes?.id;

		if (name) {
			names.push(name);
		}

		if (id) {
			ids.push(id);
		}
	}

	return { names, ids };
}

function processLinks(links: XmlEvent["links"]): Link[] {
	return asArray(links?.link).map((link) => ({
		href: link._attributes.href,
		title: link._text || "",
		type: getLinkType(link._attributes.href),
	}));
}

function processAttachments(
	attachments: XmlEvent["attachments"],
): Attachment[] {
	return asArray(attachments?.attachment).map((attachment) => ({
		type: attachment._attributes.type,
		href: attachment._attributes.href,
		title: attachment._text || "",
	}));
}

function getTitle(title: string, status: ProcessedEvent["status"]): string {
	if (status === "amendment") {
		return title.substring(10) || title;
	}

	return title;
}

function getTrackKey(event: XmlEvent): string {
	const trackSlug = event.track._attributes?.slug;
	const trackName = event.track._text || "";

	return slugify(trackSlug ?? trackName);
}

export function processXmlEvent(
	event: XmlEvent,
	roomName: string,
	day: number,
	year: string,
): ProcessedEvent | null {
	if (!event?.title?._text) {
		return null;
	}

	const title = event.title._text;
	const status = getStatus(title);

	if (status === "canceled") {
		return null;
	}

	if (!event.track?._text) {
		return null;
	}

	let type = getType(event, year);

	if (!type) {
		return null;
	}

	let track = event.track._text;
	let trackKey = getTrackKey(event);

	if (type === "other" && track === "stand") {
		return null;
	}

	const isFeatured = keynotesByYear[year]?.includes(event._attributes.id);

	if (type === "maintrack" && isFeatured) {
		type = "keynote";
		track = "Featured";
		trackKey = "featured";
	}

	const { names, ids } = processPersons(event.persons);

	return {
		day,
		isLive: false,
		status,
		type,
		track,
		trackKey,
		title: getTitle(title, status),
		persons: names,
		personIds: ids.length > 0 ? ids : undefined,
		links: processLinks(event.links),
		attachments: processAttachments(event.attachments),
		streams: buildStreamInfo(roomName),
		chat: buildChatInfo(roomName),
		room: roomName,
		url: event.url?._text,
		language: event.language?._text,
		feedbackUrl: event.feedback_url?._text,
		id: event._attributes.id,
		guid: event._attributes.guid,
		startTime: event.start._text,
		duration: event.duration._text,
		subtitle: event.subtitle?._text,
		abstract: event.abstract?._text,
		description: event.description?._text,
		isFeatured,
	};
}
