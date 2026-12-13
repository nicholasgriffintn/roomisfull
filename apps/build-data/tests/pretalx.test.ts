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
		url: "https://fosdem.org/2027/schedule/speaker/abc123/",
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
		"schedule.events.11714.attachments[0].href",
	);
});

it("keeps track identity when talks change format and rooms change by day", async () => {
	const programme = {
		...conference,
		rooms: [
			{ ...conference.rooms[0], capacity: 206 },
			{ name: "janson", description: "Janson", capacity: 1415 },
		],
		tracks: [
			{ ...conference.tracks[0], color: "#123456" },
			{ name: "Junior", slug: "junior", type: "junior", on_website: true },
			{ name: "Future", slug: "future", type: "devroom", on_website: true },
			{ name: "Hidden", slug: "hidden", type: "devroom", on_website: false },
		],
		days: [
			{
				...conference.days[0],
				rooms: {
					h1302: [
						{
							...talk,
							type: "Lightning Talk",
							guid: "abc",
							logo: "https://pretalx.fosdem.org/logo.png",
						},
						{ ...talk, id: 30, track: "Junior" },
					],
					janson: [{ ...talk, id: 31, track: "Junior", room: "janson" }],
				},
			},
			{
				...conference.days[1],
				rooms: { janson: [{ ...talk, id: 32, room: "janson" }] },
			},
		],
		fringe: [
			{
				name: "Meetup",
				location: "Brussels",
				url: "https://example.org",
				starts: "2027-01-28",
				ends: "2027-01-29",
			},
		],
	};

	vi.stubGlobal("fetch", async () => Response.json({ conference: programme }));
	const data = await buildData({ year: "2027" });

	expect(data.types.lightningtalk.eventCount).toBe(1);
	expect(data.events["11714"]).toMatchObject({
		type: "lightningtalk",
		guid: "abc",
		logoUrl: "https://pretalx.fosdem.org/logo.png",
	});
	expect(data.events["11714"].calendarUrl).toBeUndefined();
	expect(data.conference.calendarUrl).toBeUndefined();
	expect(data.tracks.archive).toMatchObject({
		type: "devroom",
		color: "#123456",
		roomsByDay: { 1: ["H.1302"], 2: ["Janson"] },
	});
	expect(data.tracks.junior.roomsByDay?.[1]).toEqual(["H.1302", "Janson"]);
	expect(data.types.junior.eventCount).toBe(2);
	expect(data.rooms["H.1302"]).toMatchObject({
		capacity: 206,
		displayName: "H.1302 (Depage)",
	});
	expect(data.conference.unscheduledTracks?.map((track) => track.id)).toEqual([
		"future",
	]);
	expect(data.conference.fringe?.[0].name).toBe("Meetup");
});

it("calculates live status from the Brussels time slot on both days", async () => {
	vi.stubGlobal("fetch", async () => Response.json({ conference }));
	vi.spyOn(Date, "now").mockReturnValue(Date.parse("2027-01-31T14:15:00Z"));

	try {
		const data = await buildData({ year: "2027" });

		expect(data.events["11714"].isLive).toBe(false);
		expect(data.events["11715"].isLive).toBe(true);
		expect(data.events["11715"].doNotRecord).toBe(true);
		expect(data.events["11715"].streams).toEqual([]);
	} finally {
		vi.restoreAllMocks();
	}
});

it("keeps announced BOFs out of Other until scheduled and recognises keynote tracks", async () => {
	const programme = structuredClone(conference);
	programme.tracks.push(
		{ name: "BOF", type: "bof", slug: "bof", on_website: true },
		{ name: "Keynotes", type: "keynote", slug: "keynotes", on_website: true },
	);
	vi.stubGlobal("fetch", async () => Response.json({ conference: programme }));

	const announced = await buildData({ year: "2027" });
	expect(announced.types.other.trackCount).toBe(0);
	expect(announced.types.keynote.trackCount).toBe(0);

	programme.days[0].rooms.h1302[0].track = "BOF";
	programme.days[1].rooms.h1302[0].track = "Keynotes";

	const scheduled = await buildData({ year: "2027" });
	expect(scheduled.tracks.bof.type).toBe("other");
	expect(scheduled.tracks.keynotes.type).toBe("keynote");
	expect(scheduled.types.other.trackCount).toBe(1);
	expect(scheduled.types.keynote.trackCount).toBe(1);
});
