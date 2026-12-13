import { constants } from "~/constants";
import type { Person } from "~/types/conference";

export type DirectorySpeaker = Pick<
	Person,
	"id" | "slug" | "name" | "avatarUrl"
>;

export const initials = Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ#");
const pageSize = 24;
const collator = new Intl.Collator("en", { sensitivity: "base" });

export type SpeakerSearch = {
	year: number;
	q?: string | number;
	letter?: string;
	page?: number;
};

export function validateSpeakerSearch({
	year,
	q,
	letter,
	page,
}: SpeakerSearch) {
	const query = typeof q === "string" || typeof q === "number" ? String(q) : "";
	return {
		year: constants.AVAILABLE_YEARS.includes(year)
			? year
			: constants.DEFAULT_YEAR,
		q: query,
		letter: !query && letter && initials.includes(letter) ? letter : undefined,
		page: page && Number.isSafeInteger(page) && page > 0 ? page : 1,
	};
}

function searchName(name: string) {
	return name.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export function indexSpeakers(persons: DirectorySpeaker[]) {
	return persons
		.map((person) => {
			const name = searchName(person.name);
			const first = name.charAt(0).toUpperCase();
			return { person, name, initial: initials.includes(first) ? first : "#" };
		})
		.sort((a, b) => collator.compare(a.name, b.name));
}

export function getSpeakerPage(
	index: ReturnType<typeof indexSpeakers>,
	{ q, letter, page }: ReturnType<typeof validateSpeakerSearch>,
) {
	const query = searchName(q);
	const results = index.filter(({ name, initial }) =>
		letter ? initial === letter : name.includes(query),
	);
	const total = results.length;
	const pages = Math.max(1, Math.ceil(total / pageSize));
	const current = Math.min(page, pages);
	const offset = (current - 1) * pageSize;
	return {
		speakers: results
			.slice(offset, offset + pageSize)
			.map(({ person }) => person),
		total,
		pages,
		current,
		offset,
	};
}
