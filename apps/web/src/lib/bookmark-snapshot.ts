import { getBookmarks } from "~/server/functions/bookmarks";

export async function getBookmarkSnapshot(year: number) {
	if (!import.meta.env.SSR) {
		return [];
	}
	return getBookmarks({ data: { year, status: "favourited" } });
}
