import type { AnnouncedTrack } from "@roomisfull/conference/types";
import { dateTimeInZone, isInSession } from "@roomisfull/conference/utils/date";
import type {
	BuildDataResult,
	ProcessedEvent,
	RoomInfo,
	TrackInfo,
} from "../../types";
import type { Schedule, ScheduleDay, VenueRoom } from "./schedule";
import { constants } from "./constants";

const buildings: Record<string, { id: string }> = constants.BUILDINGS;

function describeRoom(room: VenueRoom): RoomInfo {
	const { name, slug, capacity, displayName, navigationUrl, guid } = room;
	const buildingId = name.match(/^(AW|[A-Z])/)?.[1] ?? null;

	return {
		name,
		slug,
		capacity,
		displayName,
		navigationUrl,
		guid,
		buildingId,
		building: buildingId ? (buildings[buildingId] ?? null) : null,
		floor: name.match(/^[A-Z]+\.?([0-9]+)/)?.[1] ?? null,
		eventCount: 0,
	};
}

function countEvents(
	events: ProcessedEvent[],
	rooms: Record<string, RoomInfo>,
) {
	const names = new Set(events.map((event) => event.room));
	const tracks = new Set(events.map((event) => event.trackKey));
	const buildingIds = new Set<string>();

	for (const name of names) {
		const id = rooms[name].buildingId;

		if (id) {
			buildingIds.add(id);
		}
	}

	return {
		eventCount: events.length,
		trackCount: tracks.size,
		roomCount: names.size,
		buildingCount: buildingIds.size,
		rooms: [...names],
		buildings: [...buildingIds],
		tracks: [...tracks],
	};
}

function addTrackEvent(
	tracks: Record<string, TrackInfo>,
	event: ProcessedEvent,
	details?: AnnouncedTrack,
) {
	tracks[event.trackKey] ??= {
		id: event.trackKey,
		name: event.track,
		type: details?.type ?? event.type,
		url: details?.url,
		calendarUrl: details?.calendarUrl,
		color: details?.color,
		room: event.room,
		day: [],
		eventCount: 0,
	};

	const track = tracks[event.trackKey];

	if (!track.day.includes(event.day)) {
		track.day.push(event.day);
	}

	track.roomsByDay ??= {};
	track.roomsByDay[event.day] ??= [];
	const rooms = track.roomsByDay[event.day];

	if (!rooms.includes(event.room)) {
		rooms.push(event.room);
	}

	track.eventCount++;
}

function addDay(
	result: BuildDataResult,
	{ rooms, ...day }: ScheduleDay,
	tracks: Map<string, AnnouncedTrack>,
	now: number,
) {
	if (!rooms.length) {
		throw new Error("Invalid schedule: missing rooms for day");
	}

	for (const room of rooms) {
		result.rooms[room.name] ??= describeRoom(room);
		result.rooms[room.name].eventCount += room.events.length;
	}

	const events = rooms.flatMap((room) => room.events);
	const timeZone = result.conference.time_zone_name ?? "Europe/Brussels";

	for (const event of events) {
		if (result.events[event.id]) {
			throw new Error(`Duplicate event: ${event.id}`);
		}

		const startsAt =
			event.startsAt ?? dateTimeInZone(day.date, event.startTime, timeZone);

		result.events[event.id] = {
			...event,
			startsAt,
			isLive: isInSession(Date.parse(startsAt), event.duration, now),
		};

		addTrackEvent(result.tracks, event, tracks.get(event.trackKey));
	}

	result.days[day.id] = {
		...day,
		name: `Day ${day.id}`,
		...countEvents(events, result.rooms),
	};
}

function summariseTypes(result: BuildDataResult) {
	const events = Object.values(result.events);

	for (const type of Object.values(constants.TYPES)) {
		const matching = events.filter((event) => event.type === type.id);

		if (!matching.length && type.id === "junior") {
			continue;
		}

		const { tracks, ...counts } = countEvents(matching, result.rooms);

		result.types[type.id] = { ...type, ...counts };
	}
}

function summariseBuildings(result: BuildDataResult) {
	const events = Object.values(result.events);
	const buildingIds = new Set(Object.keys(buildings));

	for (const room of Object.values(result.rooms)) {
		if (room.buildingId) {
			buildingIds.add(room.buildingId);
		}
	}

	for (const name of buildingIds) {
		const matching = events.filter(
			(event) => result.rooms[event.room].buildingId === name,
		);

		const { trackCount, eventCount } = countEvents(matching, result.rooms);

		const roomCount = Object.values(result.rooms).filter(
			(room) => room.buildingId === name,
		).length;

		result.buildings[name] = { name, roomCount, trackCount, eventCount };
	}
}

export function processScheduleData(schedule: Schedule): BuildDataResult {
	if (!schedule.days.length) {
		throw new Error("Invalid schedule: missing day entries");
	}

	const result: BuildDataResult = {
		conference: { ...schedule.conference },
		types: {},
		buildings: {},
		days: {},
		rooms: Object.create(null),
		tracks: Object.create(null),
		events: Object.create(null),
	};

	if (schedule.persons.length) {
		result.persons = Object.fromEntries(
			schedule.persons.map((person) => [person.id, person]),
		);
	}

	const tracks = new Map(schedule.tracks?.map((track) => [track.id, track]));
	const now = Date.now();

	for (const room of schedule.rooms ?? []) {
		result.rooms[room.name] = describeRoom(room);
	}

	for (const day of schedule.days) {
		addDay(result, day, tracks, now);
	}

	if (schedule.tracks) {
		result.conference.unscheduledTracks = schedule.tracks.filter(
			(track) => !result.tracks[track.id],
		);
	}

	summariseTypes(result);
	summariseBuildings(result);

	return result;
}
