import { brand } from "@roomisfull/conference/brand";
import { getCalendarKey, getCalendarUrl } from "@roomisfull/conference/paths";
import type { ConferenceConfig } from "@roomisfull/conference/types";
import {
	dateTimeInZone,
	parseEventDuration,
} from "@roomisfull/conference/utils/date";
import { isWebUrl } from "@roomisfull/conference/utils/guards";
import type { BuildDataResult, Person, ProcessedEvent } from "../types";
import { type CalendarEvent, formatCalendar } from "../utils/calendar";
import { computeWeakEtag } from "../utils/hash";
import { slugify } from "../utils/slugs";

export interface CalendarFile {
	key: string;
	content: string;
	etag: string;
}

function eventStart(
	data: BuildDataResult,
	event: ProcessedEvent,
): number | null {
	if (event.startsAt) {
		const startsAt = Date.parse(event.startsAt);

		if (!Number.isNaN(startsAt)) {
			return startsAt;
		}
	}

	const day = data.days?.[String(event.day)];

	if (!day?.date || !event.startTime) {
		return null;
	}

	try {
		const startsAt = Date.parse(
			dateTimeInZone(
				day.date,
				event.startTime,
				data.conference.time_zone_name ?? "Europe/Brussels",
			),
		);

		return Number.isNaN(startsAt) ? null : startsAt;
	} catch {
		return null;
	}
}

function toCalendarEvent(
	data: BuildDataResult,
	event: ProcessedEvent,
	eventId: string,
	uidDomain: string,
): CalendarEvent | null {
	const start = eventStart(data, event);

	if (start === null || !event.duration) {
		return null;
	}

	const duration = parseEventDuration(event.duration);

	if (!Number.isFinite(duration)) {
		return null;
	}

	const room = data.rooms?.[event.room];
	const roomName = room?.displayName ?? event.room;
	const location = [roomName, data.conference.venue, data.conference.city]
		.filter(Boolean)
		.join(", ");
	const url = isWebUrl(event.url) ? event.url : undefined;
	const description = [
		event.subtitle,
		event.track,
		event.persons?.length ? event.persons.join(", ") : undefined,
		event.abstract ?? event.description,
		url,
	]
		.filter(Boolean)
		.join("\n");

	return {
		uid: `${event.guid ?? eventId}@${uidDomain}`,
		startsAt: new Date(start),
		endsAt: new Date(start + duration),
		summary: event.title,
		location: location || undefined,
		description: description || undefined,
		url,
	};
}

function sortEvents(events: CalendarEvent[]): CalendarEvent[] {
	return [...events].sort(
		(a, b) =>
			a.startsAt.getTime() - b.startsAt.getTime() || a.uid.localeCompare(b.uid),
	);
}

function resolvePersonIds(
	event: ProcessedEvent,
	personsByName: Map<string, Person>,
): string[] {
	if (event.personIds?.length) {
		return [...new Set(event.personIds)];
	}

	const ids = (event.persons ?? [])
		.map((name) => personsByName.get(name)?.id)
		.filter((id): id is string => Boolean(id));

	return [...new Set(ids)];
}

export async function buildCalendarFiles(
	data: BuildDataResult,
	year: string,
	config: ConferenceConfig,
): Promise<CalendarFile[]> {
	const stamp = new Date();
	stamp.setMinutes(0, 0, 0);
	const title = data.conference.title || config.name;
	const uidDomain = new URL(config.appUrl).hostname;
	const prodId = `-//${brand.name}//${title}//EN`;
	const refreshInterval = "PT1H";

	const personsByName = new Map<string, Person>();

	for (const person of Object.values(data.persons ?? {})) {
		if (person?.name && !personsByName.has(person.name)) {
			personsByName.set(person.name, person);
		}
	}

	const allEvents: CalendarEvent[] = [];
	const byTrack = new Map<string, CalendarEvent[]>();
	const byPerson = new Map<string, CalendarEvent[]>();
	const eventFiles: Array<{
		eventId: string;
		event: ProcessedEvent;
		calendar: CalendarEvent;
	}> = [];

	for (const [key, event] of Object.entries(data.events ?? {})) {
		if (!event) {
			continue;
		}

		const eventId = event.id ?? key;
		const calendar = toCalendarEvent(data, event, eventId, uidDomain);

		if (!calendar) {
			delete event.calendarUrl;
			continue;
		}

		event.calendarUrl = getCalendarUrl(
			config,
			year,
			`event-${slugify(eventId)}`,
		);
		allEvents.push(calendar);
		eventFiles.push({ eventId, event, calendar });

		if (event.trackKey) {
			const trackEvents = byTrack.get(event.trackKey) ?? [];
			trackEvents.push(calendar);
			byTrack.set(event.trackKey, trackEvents);
		}

		for (const personId of resolvePersonIds(event, personsByName)) {
			const personEvents = byPerson.get(personId) ?? [];
			personEvents.push(calendar);
			byPerson.set(personId, personEvents);
		}
	}

	const files: CalendarFile[] = [];

	const addFile = async (
		section: string | undefined,
		name: string,
		description: string | undefined,
		events: CalendarEvent[],
	) => {
		const content = formatCalendar(
			{ prodId, name, description, refreshInterval },
			sortEvents(events),
			stamp,
		);
		const etag = await computeWeakEtag(
			content.replace(/^DTSTAMP:[^\r\n]+/gm, "DTSTAMP:"),
		);

		files.push({ key: getCalendarKey(config, year, section), content, etag });
	};

	data.conference.calendarUrl = getCalendarUrl(config, year);
	await addFile(undefined, title, `Every talk at ${title}.`, allEvents);

	for (const track of Object.values(data.tracks ?? {})) {
		if (!track) {
			continue;
		}

		const section = `track-${slugify(track.id)}`;
		track.calendarUrl = getCalendarUrl(config, year, section);
		await addFile(
			section,
			`${title}: ${track.name}`,
			`Every talk in ${track.name} at ${title}.`,
			byTrack.get(track.id) ?? [],
		);
	}

	for (const track of data.conference.unscheduledTracks ?? []) {
		const section = `track-${slugify(track.id)}`;
		track.calendarUrl = getCalendarUrl(config, year, section);
		await addFile(
			section,
			`${title}: ${track.name}`,
			`Every talk in ${track.name} at ${title}.`,
			byTrack.get(track.id) ?? [],
		);
	}

	for (const person of Object.values(data.persons ?? {})) {
		if (!person) {
			continue;
		}

		const events = byPerson.get(person.id);

		if (!events?.length) {
			delete person.calendarUrl;
			continue;
		}

		const section = `speaker-${slugify(person.slug || person.id)}`;
		person.calendarUrl = getCalendarUrl(config, year, section);
		await addFile(
			section,
			`${person.name} at ${title}`,
			`Every talk by ${person.name} at ${title}.`,
			events,
		);
	}

	for (const { eventId, event, calendar } of eventFiles) {
		await addFile(
			`event-${slugify(eventId)}`,
			`${title}: ${event.title}`,
			undefined,
			[calendar],
		);
	}

	files.sort((a, b) => a.key.localeCompare(b.key));

	return files;
}
