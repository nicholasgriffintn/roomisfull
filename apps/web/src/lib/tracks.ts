import type { Event, Track } from "~/types/conference";

const normalize = (value?: string | number | null) =>
	value?.toString().trim().toLowerCase() ?? "";

export function doesEventMatchTrack(
	event: Pick<Event, "trackKey">,
	track: Pick<Track, "id" | "name">,
): boolean {
	const eventKey = normalize(event.trackKey);
	if (!eventKey) {
		return false;
	}

	const candidateKeys = [track.id, track.name]
		.filter(Boolean)
		.map((key) => normalize(key));

	return candidateKeys.includes(eventKey);
}

export function getTrackRooms(track: Track, day?: string): string[] {
	if (!track.roomsByDay) {
		return track.room ? [track.room] : [];
	}

	if (day) {
		return track.roomsByDay[day] ?? [];
	}

	return [...new Set(Object.values(track.roomsByDay).flat())];
}

export function trackMetadata(track: Track, day: string, year: number) {
	const rooms = new Set(getTrackRooms(track, day));
	const roomLinks = Array.from(rooms, (room) => ({
		text: room,
		href: `/rooms/${encodeURIComponent(room)}`,
		search: { day, year },
	}));

	const eventLabel = track.eventCount === 1 ? "event" : "events";

	return [...roomLinks, { text: `${track.eventCount} ${eventLabel}` }];
}
