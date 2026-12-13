import { getTrackRooms } from "./tracks";
import type { Event, Track } from "~/types/conference";

export function resolveListDay(
	days: { id: string }[],
	itemsByDay: Record<string, unknown[]>,
	requestedDay?: string,
): string {
	if (requestedDay && itemsByDay[requestedDay]?.length) {
		return String(requestedDay);
	}

	const firstAvailableDay = days.find((day) => itemsByDay[day.id]?.length);

	return String(firstAvailableDay?.id ?? days[0]?.id ?? "");
}

/**
 * Generic function to group items by day
 */
export function groupByDay<T>(
	items: T[],
	getDayFn: (item: T) => string | number | string[] | number[],
): Record<string, T[]> {
	return items.reduce<Record<string, T[]>>((acc, item) => {
		const dayValue = getDayFn(item);
		const days = Array.isArray(dayValue) ? dayValue : [String(dayValue)];

		for (const day of days) {
			if (!acc[day]) {
				acc[day] = [];
			}
			acc[day].push(item);
		}

		return acc;
	}, {});
}

/**
 * Helper function to group events by day
 */
export function groupEventsByDay(events: Event[]) {
	return groupByDay(events, (event) => event.day);
}

/**
 * Helper function to group tracks by day
 */
export function groupTracksByDay(tracks: Track[]) {
	const grouped = groupByDay(tracks, (track) => track.day);

	for (const [day, items] of Object.entries(grouped)) {
		grouped[day] = items.map((track) => {
			if (!track.roomsByDay) {
				return track;
			}

			const rooms = getTrackRooms(track, day);

			return { ...track, roomsByDay: { [day]: rooms } };
		});
	}

	return grouped;
}
