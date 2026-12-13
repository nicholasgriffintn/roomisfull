import { describe, expect, it } from "vitest";

import { resolveListDay } from "~/lib/grouping";
import { doesEventMatchTrack, trackMetadata } from "~/lib/tracks";

describe("doesEventMatchTrack", () => {
	it("matches events against track ids", () => {
		expect(
			doesEventMatchTrack(
				{ trackKey: "devroom" },
				{ id: "devroom", name: "Developer Room" },
			),
		).toBe(true);
	});

	it("falls back to track names for legacy keys", () => {
		expect(
			doesEventMatchTrack(
				{ trackKey: "Developer Room" },
				{ id: "devroom", name: "Developer Room" },
			),
		).toBe(true);
	});

	it("returns false when identifiers do not match", () => {
		expect(
			doesEventMatchTrack(
				{ trackKey: "other" },
				{ id: "devroom", name: "Developer Room" },
			),
		).toBe(false);
	});
});

describe("track room links", () => {
	const track = {
		id: "main",
		name: "Main Track",
		description: "",
		type: "main",
		day: [1, 2],
		room: "Janson",
		roomsByDay: { "1": ["Janson", "K.1"], "2": ["Janson"] },
		eventCount: 19,
	};

	it("shows only the selected day's rooms and links to that day", () => {
		expect(trackMetadata(track, "2", 2027)).toEqual([
			{
				text: "Janson",
				href: "/rooms/Janson",
				search: { day: "2", year: 2027 },
			},
			{ text: "19 events" },
		]);
	});

	it("links to the first day with events when the requested day is empty", () => {
		const days = [{ id: "1" }, { id: "2" }];
		const day = resolveListDay(days, { "2": ["talk"] }, "1");

		expect(trackMetadata(track, day, 2026)[0]).toMatchObject({
			href: "/rooms/Janson",
			search: { day: "2", year: 2026 },
		});
	});
});
