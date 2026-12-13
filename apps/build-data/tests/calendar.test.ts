import { fosdem } from "@roomisfull/conference/profiles/fosdem";
import { describe, expect, it, vi } from "vitest";
import { buildCalendarFiles } from "../src/lib/calendar-files";
import { uploadYearFiles } from "../src/lib/year-files";
import type { BuildDataResult } from "../src/types";
import { formatCalendar, formatCalendarDateTime } from "../src/utils/calendar";

const stamp = new Date("2027-01-01T12:00:00Z");

describe("formatCalendar", () => {
	it("serialises events with UTC times and escaped text", () => {
		const content = formatCalendar(
			{
				prodId: "-//Room is Full//FOSDEM 2027//EN",
				name: "FOSDEM 2027",
				description: "Every talk at FOSDEM 2027.",
				refreshInterval: "PT1H",
			},
			[
				{
					uid: "guid-1@fosdempwa.com",
					startsAt: new Date("2027-01-30T15:00:00+01:00"),
					endsAt: new Date("2027-01-30T15:30:00+01:00"),
					summary: "Web, history; a tale",
					location: "H.1302 (Depage), ULB",
					description: "Preserving the web\nAlice",
					url: "https://fosdem.org/2027/schedule/event/web-history/",
				},
			],
			stamp,
		);

		expect(content).toContain("\r\n");
		expect(content).not.toMatch(/(?<!\r)\n/);
		expect(content).toContain("BEGIN:VCALENDAR\r\n");
		expect(content).toContain("PRODID:-//Room is Full//FOSDEM 2027//EN\r\n");
		expect(content).toContain("REFRESH-INTERVAL;VALUE=DURATION:PT1H\r\n");
		expect(content).toContain("UID:guid-1@fosdempwa.com\r\n");
		expect(content).toContain("DTSTAMP:20270101T120000Z\r\n");
		expect(content).toContain("DTSTART:20270130T140000Z\r\n");
		expect(content).toContain("DTEND:20270130T143000Z\r\n");
		expect(content).toContain("SUMMARY:Web\\, history\\; a tale\r\n");
		expect(content).toContain("LOCATION:H.1302 (Depage)\\, ULB\r\n");
		expect(content).toContain("DESCRIPTION:Preserving the web\\nAlice\r\n");
		expect(content).toContain("END:VCALENDAR\r\n");
	});

	it("folds long lines at 75 octets without splitting characters", () => {
		const summary = `Joël ${"a".repeat(120)} fin`;
		const content = formatCalendar(
			{ prodId: "-//Room is Full//Test//EN", name: "Test" },
			[
				{
					uid: "u@fosdempwa.com",
					startsAt: new Date("2027-01-30T10:00:00Z"),
					endsAt: new Date("2027-01-30T10:30:00Z"),
					summary,
				},
			],
			stamp,
		);

		for (const line of content.split("\r\n")) {
			expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
		}

		const unfolded = content.replace(/\r\n /g, "");
		expect(unfolded).toContain(`SUMMARY:${summary}\r\n`);
	});

	it("omits empty optional fields and formats date-times in UTC", () => {
		const content = formatCalendar(
			{ prodId: "-//Room is Full//Test//EN", name: "Test" },
			[
				{
					uid: "u@fosdempwa.com",
					startsAt: new Date("2027-01-30T10:00:00Z"),
					endsAt: new Date("2027-01-30T10:30:00Z"),
					summary: "Talk",
				},
			],
			stamp,
		);

		expect(content).not.toContain("LOCATION:");
		expect(content).not.toContain("DESCRIPTION:");
		expect(content).not.toContain("URL:");
		expect(content).not.toContain("REFRESH-INTERVAL");
		expect(formatCalendarDateTime(new Date("2027-01-30T10:00:00.123Z"))).toBe(
			"20270130T100000Z",
		);
	});
});

function makeData() {
	return {
		conference: {
			title: "FOSDEM 2027",
			venue: "ULB",
			city: "Brussels, Belgium",
			time_zone_name: "Europe/Brussels",
			days: ["2027-01-30", "2027-01-31"],
			calendarUrl: "https://fosdem.org/2027/schedule/ical",
			unscheduledTracks: [{ id: "future", name: "Future", type: "devroom" }],
		},
		types: {},
		buildings: {},
		days: {
			"1": {
				id: 1,
				date: "2027-01-30",
				start: "2027-01-30T09:00:00+01:00",
				end: "2027-01-31T08:59:00+01:00",
			},
		},
		rooms: {
			"H.1302": { name: "H.1302", displayName: "H.1302 (Depage)" },
		},
		tracks: {
			archive: {
				id: "archive",
				name: "Archives",
				type: "devroom",
				calendarUrl:
					"https://fosdem.org/2027/schedule/track/archive/calendar.ics",
			},
		},
		events: {
			"1": {
				id: "1",
				guid: "guid-1",
				title: "Web history",
				track: "Archives",
				trackKey: "archive",
				room: "H.1302",
				day: 1,
				startTime: "15:00",
				duration: "00:30",
				startsAt: "2027-01-30T15:00:00+01:00",
				persons: ["Alice"],
				personIds: ["ABC123"],
				abstract: "Preserving the web",
				url: "https://fosdem.org/2027/schedule/event/web-history/",
				calendarUrl:
					"https://fosdem.org/2027/schedule/event/web-history/calendar.ics",
			},
			"2": {
				id: "2",
				title: "Panel",
				track: "Archives",
				trackKey: "archive",
				room: "H.1302",
				day: 1,
				startTime: "10:00",
				duration: "00:45",
				persons: ["Bob"],
				abstract: "Discussion",
				url: "",
			},
			"3": {
				id: "3",
				title: "Broken",
				track: "Archives",
				trackKey: "archive",
				room: "H.1302",
				day: 1,
				startTime: "12:00",
				duration: "bogus",
				persons: ["Alice"],
				personIds: ["ABC123"],
				calendarUrl: "https://fosdem.org/broken/calendar.ics",
			},
		},
		persons: {
			ABC123: {
				id: "ABC123",
				slug: "abc123",
				name: "Alice",
				calendarUrl:
					"https://fosdem.org/2027/schedule/speaker/abc123/calendar.ics",
			},
			BOB1: { id: "BOB1", slug: "bob1", name: "Bob" },
			IDLE: {
				id: "IDLE",
				slug: "idle",
				name: "Idle",
				calendarUrl: "https://fosdem.org/idle/calendar.ics",
			},
		},
	} as unknown as BuildDataResult;
}

describe("buildCalendarFiles", () => {
	it("assigns first-party calendar URLs and only includes speakers with talks", async () => {
		const data = makeData();
		const files = await buildCalendarFiles(data, "2027", fosdem);
		const keys = files.map((file) => file.key);

		expect(data.conference.calendarUrl).toBe(
			"https://r2.fosdempwa.com/fosdem-2027.ics",
		);
		expect(data.events["1"].calendarUrl).toBe(
			"https://r2.fosdempwa.com/fosdem-2027-event-1.ics",
		);
		expect(data.events["3"].calendarUrl).toBeUndefined();
		expect(data.tracks.archive.calendarUrl).toBe(
			"https://r2.fosdempwa.com/fosdem-2027-track-archive.ics",
		);
		expect(data.conference.unscheduledTracks?.[0].calendarUrl).toBe(
			"https://r2.fosdempwa.com/fosdem-2027-track-future.ics",
		);
		expect(data.persons?.ABC123.calendarUrl).toBe(
			"https://r2.fosdempwa.com/fosdem-2027-speaker-abc123.ics",
		);
		expect(data.persons?.BOB1.calendarUrl).toBe(
			"https://r2.fosdempwa.com/fosdem-2027-speaker-bob1.ics",
		);
		expect(data.persons?.IDLE.calendarUrl).toBeUndefined();

		expect(keys).toContain("fosdem-2027.ics");
		expect(keys).toContain("fosdem-2027-event-1.ics");
		expect(keys).toContain("fosdem-2027-event-2.ics");
		expect(keys).toContain("fosdem-2027-track-archive.ics");
		expect(keys).toContain("fosdem-2027-track-future.ics");
		expect(keys).not.toContain("fosdem-2027-event-3.ics");
		expect(keys).not.toContain("fosdem-2027-speaker-idle.ics");
	});

	it("builds conference calendars from instants or day and start time", async () => {
		const data = makeData();
		const files = await buildCalendarFiles(data, "2027", fosdem);
		const conference = files.find((file) => file.key === "fosdem-2027.ics");
		const speaker = files.find(
			(file) => file.key === "fosdem-2027-speaker-abc123.ics",
		);

		expect(conference?.content).toContain("UID:guid-1@fosdempwa.com");
		expect(conference?.content).toContain("DTSTART:20270130T140000Z");
		expect(conference?.content).toContain("DTSTART:20270130T090000Z");
		expect(conference?.content).toContain("UID:2@fosdempwa.com");
		expect(conference?.content).toContain(
			"LOCATION:H.1302 (Depage)\\, ULB\\, Brussels\\, Belgium",
		);
		expect(conference?.content).not.toContain("Broken");
		expect(speaker?.content).toContain("SUMMARY:Web history");
		expect(speaker?.content).not.toContain("SUMMARY:Panel");

		const again = await buildCalendarFiles(makeData(), "2027", fosdem);
		expect(again.map((file) => [file.key, file.etag])).toEqual(
			files.map((file) => [file.key, file.etag]),
		);
	});
});

describe("uploadYearFiles calendars", () => {
	it("skips unchanged calendars and removes stale ones", async () => {
		const store = new Map<string, string>();
		const bucket = {
			head: vi.fn(async (key: string) => (store.has(key) ? {} : null)),
			get: vi.fn(async (key: string) =>
				store.has(key) ? { text: async () => store.get(key) } : null,
			),
			put: vi.fn(async (key: string, value: string) => {
				store.set(key, value);
			}),
			delete: vi.fn(async (key: string) => {
				store.delete(key);
			}),
		};
		const logger = { info: vi.fn() };
		const data = makeData();

		await uploadYearFiles(bucket as never, data, "2027", logger, fosdem);
		expect(store.has("fosdem-2027.ics")).toBe(true);
		expect(store.has("fosdem-2027-calendars.json")).toBe(true);
		expect(store.has("fosdem-2027.json")).toBe(true);

		bucket.put.mockClear();
		await uploadYearFiles(bucket as never, data, "2027", logger, fosdem);
		const secondPuts = bucket.put.mock.calls.map(([key]) => key);
		expect(secondPuts.filter((key) => key.endsWith(".ics"))).toEqual([]);
		expect(secondPuts).not.toContain("fosdem-2027-calendars.json");
		expect(secondPuts).toContain("fosdem-2027.json");

		data.events["1"].title = "Web history, revised";
		delete data.events["2"];
		bucket.put.mockClear();
		bucket.delete.mockClear();
		await uploadYearFiles(bucket as never, data, "2027", logger, fosdem);
		const thirdPuts = bucket.put.mock.calls.map(([key]) => key);
		expect(thirdPuts).toContain("fosdem-2027.ics");
		expect(thirdPuts).toContain("fosdem-2027-event-1.ics");
		expect(thirdPuts).toContain("fosdem-2027-speaker-abc123.ics");
		expect(thirdPuts).toContain("fosdem-2027-calendars.json");
		expect(bucket.delete).toHaveBeenCalledWith("fosdem-2027-event-2.ics");
		expect(bucket.delete).toHaveBeenCalledWith("fosdem-2027-speaker-bob1.ics");
		expect(store.has("fosdem-2027-event-2.ics")).toBe(false);
	});
});
