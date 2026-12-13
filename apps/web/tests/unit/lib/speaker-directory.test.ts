import { expect, it } from "vitest";
import { constants } from "~/constants";
import {
	getSpeakerPage,
	indexSpeakers,
	validateSpeakerSearch,
} from "~/lib/speaker-directory";

const year = constants.DEFAULT_YEAR;

it("restores the whole directory after a search and groups accented and non-Latin names", () => {
	const index = indexSpeakers(
		["Zoë", "Émile", "李"].map((name) => ({ id: name, slug: name, name })),
	);
	const names = (search: { q?: string; letter?: string }) =>
		getSpeakerPage(
			index,
			validateSpeakerSearch({ year, ...search }),
		).speakers.map((person) => person.name);
	expect(names({ q: " EMILE ", letter: "Z" })).toEqual(["Émile"]);
	expect(names({ q: "" })).toEqual(["Émile", "Zoë", "李"]);
	expect(names({ letter: "E" })).toEqual(["Émile"]);
	expect(names({ letter: "#" })).toEqual(["李"]);
	expect(names({ q: "missing" })).toEqual([]);
});

it("bounds invalid pages and paginates after filtering without losing names", () => {
	const index = indexSpeakers(
		Array.from({ length: 26 }, (_, i) => ({
			id: String(i),
			slug: String(i),
			name: i ? "Bee" : "Ada",
		})),
	);
	const page = (page: number) =>
		getSpeakerPage(index, validateSpeakerSearch({ year, letter: "B", page }));
	const first = page(-1);
	const last = page(999);
	expect(first.current).toBe(1);
	expect(first.speakers).toHaveLength(24);
	expect(last.current).toBe(2);
	expect(last.speakers).toHaveLength(1);
	expect(
		new Set([...first.speakers, ...last.speakers].map((person) => person.id))
			.size,
	).toBe(25);
});
