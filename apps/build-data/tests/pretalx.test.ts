import { afterEach, expect, it, vi } from "vitest";
import { buildData } from "../src/providers/fosdem";

const talk = {
	id: 11714,
	slug: "fosdem-2027-11714-web-history",
	title: "Web history",
	abstract: "Preserving the web",
	language: "en",
	room: "h1302",
	track: "Archives",
	start: "15:00",
	duration: "00:30",
	do_not_record: false,
	persons: [{ code: "ABC123", name: "Alice", biography: "Archivist" }],
	links: [],
	attachments: [{ title: "Slides", type: "related", url: "/media/slides.pdf" }],
};

const conference = {
	acronym: "fosdem-2027",
	title: "FOSDEM 2027",
	start: "2027-01-30",
	end: "2027-01-31",
	time_zone_name: "Europe/Brussels",
	timeslot_duration: "00:05",
	rooms: [{ name: "h1302", description: "H.1302 (Depage)" }],
	tracks: [
		{ name: "Archives", type: "devroom", slug: "archive", on_website: true },
	],
	days: [1, 2].map((index) => ({
		index,
		date: `2027-01-${29 + index}`,
		day_start: `2027-01-${29 + index}T04:00:00+01:00`,
		day_end: `2027-01-${29 + index}T23:00:00+01:00`,
		rooms: {
			h1302: [
				index === 1
					? talk
					: {
							...talk,
							id: 11715,
							slug: "fosdem-2027-11715-panel",
							do_not_record: true,
						},
			],
		},
	})),
};

afterEach(() => {
	vi.unstubAllGlobals();
});

it("imports the published Pretalx schedule with local times and stable links", async () => {
	const fetch = vi.fn().mockResolvedValue(Response.json({ conference }));
	vi.stubGlobal("fetch", fetch);
	const result = await buildData({ year: "2027" });

	expect(fetch).toHaveBeenCalledExactlyOnceWith(
		"https://fosdem.org/2027/pretalx/schedule.json",
		expect.any(Object),
	);
	expect(result.conference.day_change).toBe("04:00:00");
	expect(result.events["11714"]).toMatchObject({
		id: "11714",
		day: 1,
		startTime: "15:00",
		room: "H.1302",
		url: "https://fosdem.org/2027/schedule/event/fosdem-2027-11714-web-history/",
		personIds: ["ABC123"],
		abstract: talk.abstract,
		attachments: [{ href: "https://pretalx.fosdem.org/media/slides.pdf" }],
	});
	expect(result.events["11715"].streams).toEqual([]);
	expect(result.persons?.ABC123).toMatchObject({
		slug: "abc123",
		biography: "Archivist",
	});
	expect(result.tracks.archive).toMatchObject({
		type: "devroom",
		day: [1, 2],
		eventCount: 2,
	});
});

it("rejects incomplete schedules and unsafe resource URLs before publication", async () => {
	const incomplete = { ...conference, days: conference.days.slice(0, 1) };
	const unsafe = structuredClone(conference);
	unsafe.days[0].rooms.h1302[0].attachments[0].url = "javascript:alert(1)";
	vi.stubGlobal(
		"fetch",
		vi
			.fn()
			.mockResolvedValueOnce(Response.json({ conference: incomplete }))
			.mockResolvedValueOnce(Response.json({ conference: unsafe })),
	);
	await expect(buildData({ year: "2027" })).rejects.toThrow(
		"Invalid FOSDEM schedule",
	);
	await expect(buildData({ year: "2027" })).rejects.toThrow(
		"Invalid normalised",
	);
});
