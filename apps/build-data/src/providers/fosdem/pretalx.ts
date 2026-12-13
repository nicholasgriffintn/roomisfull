import type { AnnouncedTrack } from "@roomisfull/conference/types";
import {
	readFringe,
	readRoom,
	readSpeaker,
	readTrack,
} from "./pretalx-details";
import { fosdem } from "@roomisfull/conference/profiles/fosdem";
import type { Person, ProcessedEvent } from "../../types";
import {
	buildChatInfo,
	buildStreamInfo,
	getLinkType,
	getStatus,
} from "./event";
import type { PretalxConference, PretalxTalk } from "./pretalx-types";
import type { Schedule, ScheduleRoom } from "./schedule";

function readTalk(
	talk: PretalxTalk,
	track: AnnouncedTrack,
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

	const url = `${baseUrl}event/${talk.slug}/`;

	return {
		id: String(talk.id),
		textFormat: "markdown",
		guid: talk.guid,
		code: talk.code,
		startsAt: talk.date,
		originUrl: talk.origin_url,
		logoUrl: talk.logo ?? undefined,
		doNotRecord: talk.do_not_record,
		recordingLicense: talk.recording_license || undefined,
		format: talk.type,
		calendarUrl: `${url}calendar.ics`,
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
		trackKey: track.id,
		type: talk.type === "Lightning Talk" ? "lightningtalk" : track.type,
		status: getStatus(talk.title),
		isLive: false,
		streams: talk.do_not_record ? [] : buildStreamInfo(room),
		chat: buildChatInfo(room),
		url,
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

function readConference(text: string, year: string): PretalxConference {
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

	return conference;
}

function readProgramme(conference: PretalxConference, baseUrl: string) {
	const rooms = conference.rooms.map(readRoom);
	const roomsBySlug = new Map(rooms.map((room) => [room.slug, room]));
	const tracks = conference.tracks
		.filter((track) => track.on_website)
		.map((track) => readTrack(track, baseUrl));
	const tracksByName = new Map(tracks.map((track) => [track.name, track]));
	const hiddenTracks = new Set(
		conference.tracks
			.filter((track) => !track.on_website)
			.map((track) => track.name),
	);
	const persons = new Map<string, Person>();

	function readSessions(
		slug: string,
		talks: PretalxTalk[],
		day: number,
	): ScheduleRoom {
		const room = roomsBySlug.get(slug);

		if (!room) {
			throw new Error(`Unknown Pretalx room: ${slug}`);
		}

		const events: ProcessedEvent[] = [];

		for (const talk of talks) {
			if (hiddenTracks.has(talk.track)) {
				continue;
			}

			const track = tracksByName.get(talk.track);

			if (!track || talk.room !== slug) {
				throw new Error(`Invalid track or room for talk ${talk.id}`);
			}

			const event = readTalk(talk, track, room.name, day, baseUrl);

			if (event.status === "canceled") {
				continue;
			}

			events.push(event);

			for (const speaker of talk.persons) {
				persons.set(speaker.code, readSpeaker(speaker, baseUrl));
			}
		}

		return { ...room, events };
	}

	const days = conference.days.map((day) => ({
		id: day.index,
		date: day.date,
		start: day.day_start,
		end: day.day_end,
		rooms: Object.entries(day.rooms).map(([slug, talks]) =>
			readSessions(slug, talks, day.index),
		),
	}));

	return { days, rooms, tracks, persons: [...persons.values()] };
}

export function parsePretalx(text: string, year: string): Schedule {
	const conference = readConference(text, year);
	const baseUrl = `${fosdem.website}/${year}/schedule/`;
	const programme = readProgramme(conference, baseUrl);

	return {
		conference: {
			acronym: conference.acronym,
			title: conference.title,
			venue: fosdem.venue,
			city: fosdem.city,
			start: conference.start,
			end: conference.end,
			days: programme.days.map((day) => day.date),
			time_zone_name: conference.time_zone_name,
			day_change: programme.days[0].start.slice(11, 19),
			timeslot_duration: conference.timeslot_duration,
			base_url: baseUrl,
			calendarUrl: `${baseUrl}ical`,
			fringe: readFringe(conference),
		},
		...programme,
	};
}
