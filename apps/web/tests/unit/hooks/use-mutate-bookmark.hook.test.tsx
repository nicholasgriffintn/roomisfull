import { onlineManager } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createQueryClientWrapper } from "../../utils/queryClient";
import { useMutateBookmark } from "~/hooks/use-mutate-bookmark";
import {
	saveLocalBookmark,
	removeLocalBookmark,
	updateLocalBookmark,
} from "~/lib/localStorage";

vi.mock("~/lib/localStorage", () => ({
	enableSync: vi.fn(),
	saveLocalBookmark: vi.fn(),
	removeLocalBookmark: vi.fn(),
	updateLocalBookmark: vi.fn(),
}));
vi.mock("~/hooks/use-auth", () => ({ useAuth: () => ({ user: { id: 7 } }) }));

const input = {
	year: 2027,
	slug: "offline",
	type: "event",
	status: "favourited",
};

describe("local bookmark edits", () => {
	it("finishes a signed-in edit without waiting for connectivity", async () => {
		const { wrapper } = createQueryClientWrapper();
		const { result } = renderHook(
			() => useMutateBookmark({ year: input.year }),
			{ wrapper },
		);
		const change = vi.fn();
		window.addEventListener("bookmark-change", change, { once: true });
		onlineManager.setOnline(false);
		try {
			await act(() => result.current.create(input));
		} finally {
			onlineManager.setOnline(true);
		}
		expect(saveLocalBookmark).toHaveBeenCalledWith({ ...input, user_id: 7 });
		expect(change).toHaveBeenCalledOnce();
	});

	it("preserves the slug for removals before a server ID arrives", async () => {
		const { wrapper } = createQueryClientWrapper();
		const { result } = renderHook(
			() => useMutateBookmark({ year: input.year }),
			{ wrapper },
		);
		await act(() =>
			result.current.create({ ...input, status: "unfavourited" }),
		);
		expect(removeLocalBookmark).toHaveBeenCalledWith(
			"2027_offline",
			false,
			expect.objectContaining({ slug: "offline" }),
		);
	});

	it("reports local write failures to the favourite button", async () => {
		const { wrapper } = createQueryClientWrapper();
		const { result } = renderHook(
			() => useMutateBookmark({ year: input.year }),
			{ wrapper },
		);
		vi.mocked(updateLocalBookmark).mockResolvedValueOnce(null);
		await expect(
			result.current.update("missing", { priority: 2 }),
		).rejects.toThrow("unavailable");
	});
});
