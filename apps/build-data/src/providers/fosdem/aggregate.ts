import type {
	BuildDataResult,
	ProcessedEvent,
	RoomInfo,
	TrackInfo,
} from "../../types";
import type { Schedule, ScheduleRoom } from "./schedule";
import { constants } from "./constants";

const buildings: Record<string, { id: string }> = constants.BUILDINGS;

function describeRoom({ name, slug }: ScheduleRoom): RoomInfo {
	const buildingId = name.match(/^(AW|[A-Z])/)?.[1] ?? null;

	return {
		name,
		slug,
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
) {
	tracks[event.trackKey] ??= {
		id: event.trackKey,
		name: event.track,
		type: event.type,
		room: event.room,
		day: [],
		eventCount: 0,
	};

	const track = tracks[event.trackKey];

	if (!track.day.includes(event.day)) {
		track.day.push(event.day);
	}

	track.eventCount++;
}

export function processScheduleData(schedule: Schedule): BuildDataResult {
	if (!schedule.days.length) {
		throw new Error("Invalid schedule: missing day entries");
	}

	const result: BuildDataResult = {
		conference: schedule.conference,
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

	for (const { rooms, ...day } of schedule.days) {
		if (!rooms.length) {
			throw new Error("Invalid schedule: missing rooms for day");
		}

		for (const room of rooms) {
			result.rooms[room.name] ??= describeRoom(room);
			result.rooms[room.name].eventCount += room.events.length;

			for (const event of room.events) {
				if (result.events[event.id]) {
					throw new Error(`Duplicate event: ${event.id}`);
				}

				result.events[event.id] = event;
				addTrackEvent(result.tracks, event);
			}
		}

		const events = rooms.flatMap((room) => room.events);

		result.days[day.id] = {
			...day,
			name: `Day ${day.id}`,
			...countEvents(events, result.rooms),
		};
	}

	const events = Object.values(result.events);

	for (const type of Object.values(constants.TYPES)) {
		const matching = events.filter((event) => event.type === type.id);
		const { tracks, ...counts } = countEvents(matching, result.rooms);

		result.types[type.id] = { ...type, ...counts };
	}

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

		const { roomCount, trackCount, eventCount } = countEvents(
			matching,
			result.rooms,
		);

		result.buildings[name] = { name, roomCount, trackCount, eventCount };
	}

	return result;
}
