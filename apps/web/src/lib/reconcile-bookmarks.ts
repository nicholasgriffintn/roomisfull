import type { Bookmark } from "~/server/db/schema";
import {
	type LocalBookmark,
	saveLocalBookmark,
	updateLocalBookmark,
	removeLocalBookmark,
} from "~/lib/localStorage";

const SERVER_BOOKMARK_FIELDS = [
	"watch_later",
	"watch_status",
	"watch_progress_seconds",
	"playback_speed",
	"last_watched_at",
	"attended",
	"attended_at",
	"attended_in_person",
	"priority",
	"last_notification_sent_at",
] as const;

type ServerBookmarkField = (typeof SERVER_BOOKMARK_FIELDS)[number];

export function getServerBookmarkFields(
	serverBookmark: Bookmark,
): Pick<Bookmark, ServerBookmarkField> {
	return {
		watch_later: serverBookmark.watch_later ?? null,
		watch_status: serverBookmark.watch_status ?? null,
		watch_progress_seconds: serverBookmark.watch_progress_seconds ?? null,
		playback_speed: serverBookmark.playback_speed ?? null,
		last_watched_at: serverBookmark.last_watched_at ?? null,
		attended: serverBookmark.attended ?? null,
		attended_at: serverBookmark.attended_at ?? null,
		attended_in_person: serverBookmark.attended_in_person ?? null,
		priority: serverBookmark.priority ?? null,
		last_notification_sent_at: serverBookmark.last_notification_sent_at ?? null,
	};
}

export async function reconcileBookmarks(
	local: LocalBookmark[],
	server: Bookmark[],
	pending: Set<string>,
	fetchedAt: number,
	userId: number,
) {
	const localBySlug = new Map(local.map((item) => [item.slug, item]));
	const serverSlugs = new Set(server.map((item) => item.slug));
	const changes: Promise<unknown>[] = [];
	for (const item of server) {
		const existing = localBySlug.get(item.slug);
		const serverFields = getServerBookmarkFields(item);
		const fields = {
			user_id: userId,
			serverId: item.id,
			type: item.type,
			status: item.status,
			...serverFields,
		};
		if (!existing) {
			changes.push(
				saveLocalBookmark(
					{ ...fields, year: item.year, slug: item.slug },
					true,
				),
			);
		} else if (
			existing.serverId !== item.id ||
			existing.status !== item.status ||
			existing.type !== item.type ||
			SERVER_BOOKMARK_FIELDS.some(
				(field) => existing[field] !== serverFields[field],
			)
		) {
			changes.push(updateLocalBookmark(existing.id, fields, true));
		}
	}
	for (const item of local) {
		if (
			fetchedAt &&
			item.serverId &&
			!pending.has(item.id) &&
			(!item.user_id || item.user_id === userId) &&
			!serverSlugs.has(item.slug) &&
			Date.parse(item.updated_at ?? item.created_at) <= fetchedAt
		) {
			changes.push(removeLocalBookmark(item.id, true));
		}
	}
	const results = await Promise.allSettled(changes);
	for (const result of results) {
		if (result.status === "rejected") {
			console.error("Could not reconcile bookmark", result.reason);
		}
	}
	return results.some(
		(result) => result.status === "fulfilled" && result.value,
	);
}
