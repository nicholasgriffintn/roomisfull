import {
	getSyncQueue,
	removeFromSyncQueue,
	updateLocalBookmark,
	type SyncQueueItem,
} from "~/lib/localStorage";
import { withRetry } from "~/lib/withRetry";
import {
	createBookmark,
	deleteBookmark,
	updateBookmark,
} from "~/server/functions/bookmarks";
import type { SyncResult } from "~/lib/backgroundSync/types";
import { normalizeServerActionResult } from "~/lib/backgroundSync/utils";
import { generateBookmarkId } from "~/lib/bookmark-id";
import { withBookmarkSyncLock } from "~/lib/backgroundSync/bookmarkSyncLock";

const SYNCED_BOOKMARK_FIELDS = [
	"priority",
	"last_notification_sent_at",
	"watch_later",
	"watch_status",
	"watch_progress_seconds",
	"playback_speed",
	"last_watched_at",
	"attended",
	"attended_at",
	"attended_in_person",
] as const;

function getSyncedBookmarkUpdates(data: Record<string, unknown>) {
	const updates: Record<string, unknown> = {};
	for (const field of SYNCED_BOOKMARK_FIELDS) {
		if (data[field] !== undefined) {
			updates[field] = data[field];
		}
	}
	return updates;
}

async function sendBookmark(item: SyncQueueItem, userId?: number) {
	const { year, slug, type, serverId } = item.data;
	const syncedUpdates = getSyncedBookmarkUpdates(item.data);
	const removing = item.action === "delete";
	const status = removing ? "unfavourited" : item.data.status;
	if (item.data.user_id && item.data.user_id !== userId) {
		throw new Error("Bookmark belongs to another account");
	}
	if (removing && !slug) {
		if (!serverId) {
			return;
		}
		const result = normalizeServerActionResult(
			await withRetry((options) =>
				deleteBookmark({ signal: options?.signal, data: { id: serverId } }),
			),
		);
		if (!result.success && result.statusCode !== 404) {
			throw new Error(result.error);
		}
		return;
	}
	let id = serverId;
	if (!id || item.action === "create") {
		const result = normalizeServerActionResult(
			await withRetry((options) =>
				createBookmark({
					signal: options?.signal,
					data: {
						year,
						slug,
						expectedUserId: userId,
						type: type.replace(/^bookmark_/, ""),
						status,
					},
				}),
			),
		);
		if (!result.success) {
			throw new Error(result.error);
		}
		if (userId) {
			id = generateBookmarkId(userId, year, slug);
		}
		if (removing || Object.keys(syncedUpdates).length === 0) {
			return id;
		}
	}
	if (!id) {
		throw new Error("Missing bookmark ID");
	}
	const result = normalizeServerActionResult(
		await withRetry((options) =>
			updateBookmark({
				signal: options?.signal,
				data: {
					id,
					updates: {
						status,
						...syncedUpdates,
					},
				},
			}),
		),
	);
	if (!result.success && !(removing && result.statusCode === 404)) {
		throw new Error(result.error);
	}
	return id;
}

export async function syncBookmarksToServer(
	userId?: number,
): Promise<SyncResult> {
	return withBookmarkSyncLock(async () => {
		const items = (await getSyncQueue()).filter(
			(item) => item.type === "bookmark",
		);
		const errors: string[] = [];
		let syncedCount = 0;
		async function drain() {
			for (let item = items.shift(); item; item = items.shift()) {
				try {
					const serverId = await sendBookmark(item, userId);
					if (item.revision) {
						await removeFromSyncQueue(item.id, item.revision);
					} else {
						await removeFromSyncQueue(item.id);
					}
					if (serverId && !item.data.serverId && item.action !== "delete") {
						await updateLocalBookmark(item.id, { serverId }, true);
					}
					syncedCount++;
				} catch (error) {
					errors.push(error instanceof Error ? error.message : String(error));
				}
			}
		}
		await Promise.all(Array.from({ length: Math.min(items.length, 4) }, drain));
		return { success: errors.length === 0, syncedCount, errors };
	});
}
