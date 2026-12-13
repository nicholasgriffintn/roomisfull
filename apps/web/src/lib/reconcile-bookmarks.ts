import type { Bookmark } from "~/server/db/schema";
import {
	type LocalBookmark,
	saveLocalBookmark,
	updateLocalBookmark,
	removeLocalBookmark,
} from "~/lib/localStorage";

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
		const fields = {
			user_id: userId,
			serverId: item.id,
			type: item.type,
			status: item.status,
			watch_later: item.watch_later ?? null,
			priority: item.priority ?? null,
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
			existing.watch_later !== fields.watch_later ||
			existing.priority !== fields.priority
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
