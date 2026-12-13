import { fosdem } from "@roomisfull/conference/profiles/fosdem";
import type { Person, ProcessedEvent } from "../../types";
import {
	buildChatInfo,
	buildStreamInfo,
	getLinkType,
	getStatus,
} from "./event";
import type {
	PretalxConference,
	PretalxTalk,
	PretalxTrack,
} from "./pretalx-types";
import type { Schedule, ScheduleRoom } from "./schedule";

function eventType(track: PretalxTrack) {
	if (track.slug === "devrandom") {
		return "lightningtalk";
	}

	if (track.type === "maintrack" || track.type === "devroom") {
		return track.type;
	}

	return "other";
}

function readTalk(
	talk: PretalxTalk,
	track: PretalxTrack,
	room: string,
	day: number,
	baseUrl: string,
): ProcessedEvent {
	if (
		!Number.isSafeInteger(talk.id) ||
		typeof talk.slug !== "string" ||
		!/^[a-z0-9-]+$/.test(talk.slug)
	) {
		throw new Error("Invalid Pretalx talk identifier");
	}

	return {
		id: String(talk.id),
		title: talk.title,
		subtitle: talk.subtitle,
		abstract: talk.abstract,
		description: talk.description ?? undefined,
		language: talk.language,
		day,
		startTime: talk.start,
		duration: talk.duration,
		room,
		track: track.name,
		trackKey: track.slug,
		type: eventType(track),
		status: getStatus(talk.title),
		isLive: day === 1 && !talk.do_not_record,
		streams: talk.do_not_record ? [] : buildStreamInfo(room),
		chat: buildChatInfo(room),
		url: `${baseUrl}event/${talk.slug}/`,
		feedbackUrl: talk.feedback_url,
		persons: talk.persons.map((person) => person.name),
		personIds: talk.persons.map((person) => person.code),
		links: talk.links.map(({ url, title }) => ({
			href: url,
			title,
			type: getLinkType(url),
		})),
		attachments: talk.attachments.map(({ url, title, type }) => ({
			href: new URL(url, "https://pretalx.fosdem.org").href,
			title,
			type,
		})),
	};
}

export function parsePretalx(text: string, year: string): Schedule {
	const { conference }: { conference: PretalxConference } = JSON.parse(text);

	if (
		conference?.acronym !== `fosdem-${year}` ||
		conference.days.length !== 2 ||
		conference.time_zone_name !== fosdem.timeZone
	) {
		throw new Error(`Invalid FOSDEM schedule for ${year}`);
	}

	const dates = fosdem.editions[year]?.dates;

	if (dates && conference.days.some((day, i) => day.date !== dates[i])) {
		throw new Error(`Unexpected FOSDEM dates for ${year}`);
	}

	const baseUrl = `${fosdem.website}/${year}/schedule/`;
	const tracks = new Map(conference.tracks.map((track) => [track.name, track]));
	const roomNames = new Map(
		conference.rooms.map((room) => [
			room.name,
			room.description.split(" (")[0],
		]),
	);
	const persons = new Map<string, Person>();

	function readRoom(
		slug: string,
		talks: PretalxTalk[],
		day: number,
	): ScheduleRoom {
		const name = roomNames.get(slug);

		if (!name) {
			throw new Error(`Unknown Pretalx room: ${slug}`);
		}

		const events: ProcessedEvent[] = [];

		for (const talk of talks) {
			const track = tracks.get(talk.track);

			if (!track || talk.room !== slug) {
				throw new Error(`Invalid track or room for talk ${talk.id}`);
			}

			if (track.on_website === false) {
				continue;
			}

			const event = readTalk(talk, track, name, day, baseUrl);

			if (event.status === "canceled") {
				continue;
			}

			events.push(event);

			for (const person of talk.persons) {
				persons.set(person.code, {
					id: person.code,
					slug: person.code.toLowerCase(),
					name: person.name,
					biography: person.biography ?? undefined,
				});
			}
		}

		return { slug, name, events };
	}

	const days = conference.days.map((day) => {
		const rooms = Object.entries(day.rooms).map(([slug, talks]) =>
			readRoom(slug, talks, day.index),
		);

		return {
			id: day.index,
			date: day.date,
			start: day.day_start,
			end: day.day_end,
			rooms,
		};
	});

	return {
		conference: {
			acronym: conference.acronym,
			title: conference.title,
			venue: fosdem.venue,
			city: fosdem.city,
			start: conference.start,
			end: conference.end,
			days: days.map((day) => day.date),
			time_zone_name: conference.time_zone_name,
			day_change: days[0].start.slice(11, 19),
			timeslot_duration: conference.timeslot_duration,
			base_url: baseUrl,
		},
		days,
		persons: [...persons.values()],
	};
}
