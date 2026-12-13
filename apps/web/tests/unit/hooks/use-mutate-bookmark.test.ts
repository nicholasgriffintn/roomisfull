import { describe, expect, it, vi } from "vitest";
import { syncBookmarksToServer } from "~/lib/backgroundSync/syncBookmarksToServer";
import { removeFromSyncQueue } from "~/lib/localStorage";
import { createBookmark } from "~/server/functions/bookmarks";

vi.mock("~/lib/localStorage", () => ({
	getSyncQueue: async () => [
		{
			id: "2027_talk",
			type: "bookmark",
			action: "delete",
			revision: "latest",
			data: { year: 2027, slug: "talk", type: "bookmark_event" },
		},
	],
	removeFromSyncQueue: vi.fn(),
}));
vi.mock("~/server/functions/bookmarks", () => ({ createBookmark: vi.fn() }));

describe("offline unfavourite", () => {
	it("keeps a failed edit queued and retries by slug without a server ID", async () => {
		vi.mocked(createBookmark)
			.mockResolvedValueOnce(null)
			.mockResolvedValueOnce({ success: true, data: true });
		expect((await syncBookmarksToServer(7)).success).toBe(false);
		expect(removeFromSyncQueue).not.toHaveBeenCalled();
		expect((await syncBookmarksToServer(7)).success).toBe(true);
		expect(createBookmark).toHaveBeenCalledWith(
			expect.objectContaining({
				data: expect.objectContaining({
					slug: "talk",
					type: "event",
					status: "unfavourited",
				}),
			}),
		);
		expect(removeFromSyncQueue).toHaveBeenCalledWith("2027_talk", "latest");
	});
});
