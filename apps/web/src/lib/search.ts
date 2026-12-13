import type { FuseResult, FuseOptionKey } from "fuse.js";

import type { Event, Track, RoomData } from "~/types/conference";
import { getTrackRooms, doesEventMatchTrack } from "~/lib/tracks";
import { isEvent } from "~/lib/type-guards";

export interface SearchResult {
	type: "type" | "track" | "event" | "room";
	item: any;
	score?: number;
}

export interface SearchResults {
	tracks: Track[];
	events: Event[];
	rooms: RoomData[];
}

const COMMON_FUSE_OPTIONS = {
	threshold: 0.4,
	includeScore: true,
	useExtendedSearch: true,
	ignoreLocation: true,
};

export const TRACK_SEARCH_KEYS = [
	{ name: "name", weight: 1.0 },
	{ name: "type", weight: 0.8 },
	{ name: "description", weight: 0.6 },
	{ name: "room", weight: 0.4 },
	{
		name: "roomsByDay",
		weight: 0.4,
		getFn: (track: Track) => getTrackRooms(track),
	},
];

export const EVENT_SEARCH_KEYS = [
	{ name: "title", weight: 1.0 },
	{ name: "persons", weight: 0.9 },
	{ name: "track", weight: 0.8 },
	{ name: "abstract", weight: 0.7 },
	{ name: "description", weight: 0.6 },
	{ name: "room", weight: 0.4 },
];

export const ROOM_SEARCH_KEYS = [
	{ name: "name", weight: 1.0 },
	{ name: "displayName", weight: 0.9 },
	{ name: "slug", weight: 0.8 },
	{ name: "buildingId", weight: 0.6 },
];

export function createSearchIndex<T>(
	FuseImpl: any,
	items: T[],
	keys: FuseOptionKey<T>[],
) {
	return new FuseImpl(items, {
		...COMMON_FUSE_OPTIONS,
		keys,
	});
}

export function formatSearchResults<T>(
	results: FuseResult<T>[],
	type: SearchResult["type"],
	limit: number,
): SearchResult[] {
	return results
		.sort((a, b) => (a.score || 0) - (b.score || 0))
		.slice(0, limit)
		.map((result) => ({
			type,
			item: result.item,
			score: result.score,
		}));
}

export function formatTrack(
	track: Track,
	scheduleEvents: Record<string, Event>,
): Track {
	const eventCount =
		track.eventCount ??
		Object.values(scheduleEvents || {}).filter(
			(event) => isEvent(event) && doesEventMatchTrack(event, track),
		).length;

	return { ...track, eventCount };
}

export function formatEvent(event: Event) {
	return {
		id: event.id,
		title: event.title,
		startTime: event.startTime,
		startsAt: event.startsAt,
		duration: event.duration,
		day: event.day,
		room: event.room,
		persons: event.persons,
		track: event.track,
		trackKey: event.trackKey,
		type: event.type,
		isLive: event.isLive,
	};
}

export function formatRoom(room: RoomData): RoomData {
	return {
		name: room.name,
		displayName: room.displayName,
		capacity: room.capacity,
		slug: room.slug,
		buildingId: room.buildingId || room.building?.id,
		eventCount: room.eventCount,
		trackCount: room.trackCount,
	};
}
