import { describe, expect, it } from "vitest";

import {
	buildDemoNextUpSchedule,
	getBookmarkedEventsToday,
	getNextUp,
} from "~/lib/next-up";
import type { Conference, Event } from "~/types/conference";

function makeEvent(
	id: string,
	startTime: string,
	duration: string,
	trackKey: string,
): Event {
	return {
		id,
		title: id,
		startTime,
		duration,
		trackKey,
		day: "1",
		room: "Room 1",
	} as Event;
}

const scheduleData = {
	conference: {
		start: "2027-01-30",
		end: "2027-01-31",
		days: ["2027-01-30", "2027-01-31"],
		time_zone_name: "Europe/Brussels",
	},
	events: {
		live: makeEvent("live", "10:30", "01:00", "main"),
		next: makeEvent("next", "12:00", "00:45", "devroom-x"),
		later: makeEvent("later", "15:00", "00:45", "main"),
	},
	tracks: {},
} as unknown as Conference;

describe("getNextUp", () => {
	const now = new Date("2027-01-30T10:00:00Z");

	it("resolves event and track bookmarks into current and next", () => {
		const result = getNextUp(
			scheduleData,
			[
				{ slug: "live", type: "event" },
				{ slug: "devroom-x", type: "track" },
			],
			now,
		);

		expect(result.current.map((event) => event.id)).toEqual(["live"]);
		expect(result.next?.id).toBe("next");
	});

	it("builds a demo schedule relative to now for local preview", () => {
		const base = new Date("2026-12-13T10:00:00Z");
		const demo = buildDemoNextUpSchedule(base);
		const result = getNextUp(demo.scheduleData, demo.bookmarks, base);

		expect(result.current.map((event) => event.id)).toEqual(["demo-live"]);
		expect(result.next?.id).toBe("demo-next");
	});

	it("counts bookmarked events happening today in conference time", () => {
		expect(
			getBookmarkedEventsToday(
				scheduleData,
				[
					{ slug: "live", type: "event" },
					{ slug: "next", type: "event" },
				],
				now,
			),
		).toHaveLength(2);
	});
});
