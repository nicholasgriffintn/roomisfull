import { requireReference } from "./fields";
import type { BuildDataResult, TrackInfo } from "../types";
import { validateScheduleFields } from "./schedule-details";

function validateDates({ conference, days }: BuildDataResult) {
	if (Object.keys(days).length !== conference.days.length) {
		throw new Error("Schedule days do not match conference dates");
	}

	for (const [id, day] of Object.entries(days)) {
		if (String(day.id) !== id || conference.days[day.id - 1] !== day.date) {
			throw new Error(`Unexpected date for schedule day ${id}`);
		}

		if (Date.parse(day.start) >= Date.parse(day.end)) {
			throw new Error(`Invalid time range for schedule day ${id}`);
		}
	}

	for (const activity of conference.fringe ?? []) {
		if (Date.parse(activity.starts) > Date.parse(activity.ends)) {
			throw new Error(`Invalid dates for fringe event ${activity.name}`);
		}
	}
}

function validateTrackRooms(track: TrackInfo, rooms: BuildDataResult["rooms"]) {
	for (const [day, names] of Object.entries(track.roomsByDay ?? {})) {
		if (!track.day.includes(Number(day))) {
			throw new Error(`Unexpected day ${day} for track ${track.id}`);
		}

		for (const name of names) {
			requireReference(rooms, name, `track ${track.id} room`);
		}
	}
}

function validateTracks({ tracks, types, rooms, days }: BuildDataResult) {
	for (const [id, track] of Object.entries(tracks)) {
		if (track.id !== id) {
			throw new Error(`Track ID does not match key ${id}`);
		}

		requireReference(types, track.type, `track ${id} type`);
		requireReference(rooms, track.room, `track ${id} room`);

		for (const day of track.day) {
			requireReference(days, day, `track ${id} day`);
		}

		validateTrackRooms(track, rooms);
	}
}

function validateEvents({
	events,
	tracks,
	rooms,
	days,
	types,
}: BuildDataResult) {
	for (const [id, event] of Object.entries(events)) {
		if (event.id !== id) {
			throw new Error(`Event ID does not match key ${id}`);
		}

		requireReference(tracks, event.trackKey, `event ${id} track`);
		requireReference(rooms, event.room, `event ${id} room`);
		requireReference(days, event.day, `event ${id} day`);
		requireReference(types, event.type, `event ${id} type`);

		const { roomsByDay } = tracks[event.trackKey];

		if (roomsByDay && !roomsByDay[event.day]?.includes(event.room)) {
			throw new Error(`Invalid room assignment for event ${id}`);
		}
	}
}

export function validateSchedule(
	data: unknown,
): asserts data is BuildDataResult {
	validateScheduleFields(data);
	validateDates(data);
	validateTracks(data);
	validateEvents(data);
}
