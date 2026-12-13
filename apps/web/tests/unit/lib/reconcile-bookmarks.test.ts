import { describe, expect, it } from "vitest";

import { getServerBookmarkFields } from "~/lib/reconcile-bookmarks";
import type { Bookmark } from "~/server/db/schema";

const serverBookmark: Bookmark = {
	id: "1_2024_event-1",
	slug: "event-1",
	user_id: 1,
	type: "bookmark_event",
	status: "favourited",
	year: 2024,
	priority: 2,
	last_notification_sent_at: null,
	watch_later: true,
	watch_status: "watching",
	watch_progress_seconds: 300,
	playback_speed: "1.25",
	last_watched_at: "2024-01-01T00:00:00.000Z",
	attended: true,
	attended_at: "2024-01-01T00:00:00.000Z",
	attended_in_person: false,
	created_at: "2024-01-01T00:00:00.000Z",
	updated_at: "2024-01-01T00:00:00.000Z",
};

describe("getServerBookmarkFields", () => {
	it("carries watch later, progress and attended fields for local storage", () => {
		expect(getServerBookmarkFields(serverBookmark)).toEqual({
			watch_later: true,
			watch_status: "watching",
			watch_progress_seconds: 300,
			playback_speed: "1.25",
			last_watched_at: "2024-01-01T00:00:00.000Z",
			attended: true,
			attended_at: "2024-01-01T00:00:00.000Z",
			attended_in_person: false,
			priority: 2,
			last_notification_sent_at: null,
		});
	});

	it("normalises missing server values to null", () => {
		const fields = getServerBookmarkFields({
			...serverBookmark,
			watch_later: null,
			watch_status: null,
			attended: null,
		});
		expect(fields.watch_later).toBeNull();
		expect(fields.watch_status).toBeNull();
		expect(fields.attended).toBeNull();
	});
});
