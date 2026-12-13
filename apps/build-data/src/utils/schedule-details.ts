import { isStringArray, isWebUrl } from "@roomisfull/conference/utils/guards";
import {
	fields,
	isBoolean,
	isCount,
	isDate,
	isImageUrl,
	isString,
	listOf,
	nullable,
	optional,
	recordOf,
} from "./fields";
import type { BuildDataResult } from "../types";

const optionalText = optional(isString);
const optionalUrl = optional(isWebUrl);
const optionalImage = optional(isImageUrl);
const optionalEventUrl = optional((value) => value === "" || isWebUrl(value));

const trackDetails = {
	id: isString,
	name: isString,
	type: isString,
	color: optional((value) => isString(value) && /^#[a-f\d]{6}$/i.test(value)),
	url: optionalUrl,
	calendarUrl: optionalUrl,
	roomsByDay: optional(recordOf(isStringArray)),
};

const track = fields({
	...trackDetails,
	room: isString,
	day: listOf(Number.isInteger),
	eventCount: isCount,
});

const fringeEvent = fields({
	name: isString,
	location: isString,
	url: isWebUrl,
	starts: isDate,
	ends: isDate,
	cost: optionalText,
	registration: optionalText,
	contact: optionalText,
});

const conference = fields({
	title: isString,
	start: isDate,
	end: isDate,
	time_zone_name: isString,
	days: listOf(isDate),
	acronym: optionalText,
	subtitle: optionalText,
	venue: optionalText,
	city: optionalText,
	day_change: optionalText,
	timeslot_duration: optionalText,
	base_url: optionalText,
	calendarUrl: optionalUrl,
	fringe: optional(listOf(fringeEvent)),
	unscheduledTracks: optional(listOf(fields(trackDetails))),
});

const person = fields({
	textFormat: optional((value) => value === "markdown"),
	id: isString,
	name: isString,
	slug: isString,
	guid: optionalText,
	biography: optionalText,
	extended_biography: optionalText,
	avatarUrl: optionalImage,
	url: optionalUrl,
	calendarUrl: optionalUrl,
});

const room = fields({
	name: isString,
	slug: isString,
	displayName: optionalText,
	guid: optionalText,
	navigationUrl: optionalUrl,
	capacity: optional(isCount),
	eventCount: isCount,
	buildingId: nullable(isString),
	building: nullable(fields({ id: isString })),
	floor: nullable(isString),
});

const counts = {
	eventCount: isCount,
	trackCount: isCount,
	roomCount: isCount,
};

const summary = {
	...counts,
	name: isString,
	buildingCount: isCount,
	rooms: isStringArray,
	buildings: isStringArray,
};

const day = fields({
	...summary,
	id: Number.isInteger,
	date: isDate,
	start: isDate,
	end: isDate,
	tracks: isStringArray,
});

const resource = { href: isWebUrl, title: isString };
const link = fields({ ...resource, type: nullable(isString) });
const media = fields({ ...resource, type: isString });
const clockTime = /^([01]\d|2[0-3]):[0-5]\d$/;
const duration = /^\d{2,}:[0-5]\d$/;
const statuses = new Set(["canceled", "amendment", "running", "unknown"]);

const event = fields({
	textFormat: optional((value) => value === "markdown"),
	id: isString,
	title: isString,
	type: isString,
	track: isString,
	trackKey: isString,
	room: isString,
	day: Number.isInteger,
	startTime: (value) => isString(value) && clockTime.test(value),
	duration: (value) => isString(value) && duration.test(value),
	startsAt: optional(isDate),
	status: (value) => isString(value) && statuses.has(value),
	isLive: isBoolean,
	isFeatured: optional(isBoolean),
	doNotRecord: optional(isBoolean),
	persons: isStringArray,
	personIds: optional(isStringArray),
	guid: optionalText,
	code: optionalText,
	format: optionalText,
	recordingLicense: optionalText,
	language: optionalText,
	subtitle: optionalText,
	abstract: optionalText,
	description: optionalText,
	chat: nullable(isWebUrl),
	url: optionalEventUrl,
	feedbackUrl: optionalEventUrl,
	logoUrl: optionalImage,
	calendarUrl: optionalUrl,
	originUrl: optionalUrl,
	links: listOf(link),
	attachments: listOf(media),
	streams: listOf(media),
});

const schedule = fields({
	conference,
	events: recordOf(event),
	tracks: recordOf(track),
	rooms: recordOf(room),
	days: recordOf(day),
	types: recordOf(fields({ ...summary, id: isString })),
	buildings: recordOf(fields({ ...counts, name: isString })),
	persons: optional(recordOf(person)),
});

export function validateScheduleFields(
	data: unknown,
): asserts data is BuildDataResult {
	if (!schedule(data, "schedule")) {
		throw new Error("Invalid normalised conference schedule");
	}
}
