import { parseEventDuration } from "@roomisfull/conference/utils/date";
import { createStandardDate, getEventDateTime } from "~/lib/dateTime";
import type { Conference, Event } from "~/types/conference";

export interface BookmarkedEventRef {
	type: "bookmark_event" | "event" | "bookmark_track" | "track" | string;
	slug: string;
}

export function resolveBookmarkedEvents(
	scheduleData: Conference,
	bookmarks: BookmarkedEventRef[],
): Event[] {
	if (!scheduleData?.events) {
		return [];
	}
	const slugs = new Set(bookmarks.map((bookmark) => bookmark.slug));
	const trackKeys = new Set<string>();
	for (const slug of slugs) {
		trackKeys.add(slug);
		const track = scheduleData.tracks?.[slug];
		if (track?.name) {
			trackKeys.add(track.name);
		}
	}

	const resolved = new Map<string, Event>();
	for (const slug of slugs) {
		const event = scheduleData.events[slug];
		if (event) {
			resolved.set(event.id ?? slug, event);
		}
	}
	for (const event of Object.values(scheduleData.events)) {
		if (
			trackKeys.has(event.trackKey) ||
			(event.track !== undefined && trackKeys.has(String(event.track)))
		) {
			resolved.set(event.id ?? event.title, event);
		}
	}

	return [...resolved.values()].sort((a, b) => {
		const aStart = getEventDateTime(a, scheduleData.conference)?.getTime() ?? 0;
		const bStart = getEventDateTime(b, scheduleData.conference)?.getTime() ?? 0;
		return aStart - bStart;
	});
}

export interface NextUp {
	current: Event[];
	next: Event | null;
}

export function getNextUp(
	scheduleData: Conference,
	bookmarks: BookmarkedEventRef[],
	now = new Date(),
): NextUp {
	const events = resolveBookmarkedEvents(scheduleData, bookmarks)
		.map((event) => {
			const start = getEventDateTime(event, scheduleData.conference);
			if (!start) {
				return null;
			}
			const end = new Date(
				start.getTime() + parseEventDuration(event.duration),
			);
			return { event, start, end };
		})
		.filter((entry): entry is { event: Event; start: Date; end: Date } =>
			Boolean(entry),
		);

	const current = events
		.filter(({ start, end }) => start <= now && now < end)
		.map(({ event }) => event);
	const nextEntry = events.find(({ start }) => start > now);
	return { current, next: nextEntry?.event ?? null };
}

export function buildDemoNextUpSchedule(now: Date): {
	scheduleData: Conference;
	bookmarks: BookmarkedEventRef[];
} {
	const at = (offsetMinutes: number) =>
		new Date(now.getTime() + offsetMinutes * 60000).toISOString();
	const makeDemoEvent = (
		id: string,
		title: string,
		room: string,
		offsetMinutes: number,
	): Event =>
		({
			id,
			title,
			room,
			startsAt: at(offsetMinutes),
			duration: "00:45",
			day: "1",
			trackKey: "demo",
		}) as Event;

	const scheduleData = {
		conference: {
			start: now.toISOString(),
			end: now.toISOString(),
			days: [now.toISOString().slice(0, 10)],
			time_zone_name: "Europe/Brussels",
		},
		events: {
			"demo-live": makeDemoEvent(
				"demo-live",
				"Demo talk — running now",
				"Demo Room A",
				-10,
			),
			"demo-next": makeDemoEvent(
				"demo-next",
				"Demo talk — starting soon",
				"Demo Room B",
				25,
			),
			"demo-later": makeDemoEvent(
				"demo-later",
				"Demo talk — later (not bookmarked)",
				"Demo Room C",
				120,
			),
		},
		tracks: {},
	} as unknown as Conference;

	return {
		scheduleData,
		bookmarks: [
			{ slug: "demo-live", type: "event" },
			{ slug: "demo-next", type: "event" },
		],
	};
}

export function getBookmarkedEventsToday(
	scheduleData: Conference,
	bookmarks: BookmarkedEventRef[],
	now = new Date(),
): Event[] {
	const today = createStandardDate(now);
	const todayKey = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;
	return resolveBookmarkedEvents(scheduleData, bookmarks).filter((event) => {
		const start = getEventDateTime(event, scheduleData.conference);
		if (!start) {
			return false;
		}
		const startDate = createStandardDate(start);
		return (
			`${startDate.getFullYear()}-${startDate.getMonth()}-${startDate.getDate()}` ===
			todayKey
		);
	});
}
