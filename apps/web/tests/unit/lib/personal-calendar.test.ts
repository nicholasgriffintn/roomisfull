import { describe, expect, it } from "vitest";

import { buildPersonalCalendar } from "~/lib/personal-calendar";
import type { Conference, Event } from "~/types/conference";

const scheduleData = {
	conference: {
		start: "2027-01-30",
		end: "2027-01-31",
		days: ["2027-01-30", "2027-01-31"],
		time_zone_name: "Europe/Brussels",
	},
} as unknown as Conference;

const event = {
	id: "my-talk",
	title: "Hello, World; Again",
	abstract: "One\nTwo",
	startTime: "11:30",
	duration: "00:45",
	day: "1",
	room: "Janson",
	trackKey: "main",
} as unknown as Event;

describe("buildPersonalCalendar", () => {
	it("builds a UTC calendar entry with a reminder alarm", () => {
		const calendar = buildPersonalCalendar(
			scheduleData,
			[event],
			new Date("2027-01-01T00:00:00Z"),
		);

		expect(calendar).toContain("BEGIN:VCALENDAR");
		expect(calendar).toContain("UID:my-talk@roomisfull");
		expect(calendar).toContain("DTSTART:20270130T103000Z");
		expect(calendar).toContain("DTEND:20270130T111500Z");
		expect(calendar).toContain("SUMMARY:Hello\\, World\\; Again");
		expect(calendar).toContain("LOCATION:Janson");
		expect(calendar).toContain("TRIGGER:-PT15M");
		expect(calendar).toContain("END:VCALENDAR");
	});
});
