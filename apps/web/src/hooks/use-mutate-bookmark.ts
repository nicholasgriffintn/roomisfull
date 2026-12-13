"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "~/hooks/use-auth";
import {
	saveLocalBookmark,
	removeLocalBookmark,
	updateLocalBookmark,
	enableSync,
	type LocalBookmark,
} from "~/lib/localStorage";
import type { Bookmark } from "~/server/db/schema";
import { bookmarkQueryKeys } from "~/lib/query-keys";

export type CreateBookmarkInput = Pick<
	LocalBookmark,
	"year" | "type" | "slug" | "status"
>;

export function useMutateBookmark({ year }: { year: number }) {
	const queryClient = useQueryClient();
	const { user } = useAuth();

	async function refresh() {
		await queryClient.invalidateQueries({
			queryKey: bookmarkQueryKeys.local(year),
		});
		window.dispatchEvent(new Event("bookmark-change"));
	}

	async function create(input: CreateBookmarkInput) {
		if (user?.id) {
			enableSync();
		}
		if (input.status === "unfavourited") {
			await removeLocalBookmark(`${input.year}_${input.slug}`, false, input);
			if (user?.id) {
				queryClient.setQueryData<Bookmark[]>(
					bookmarkQueryKeys.list(year, user.id),
					(previous) =>
						previous?.filter((bookmark) => bookmark.slug !== input.slug),
				);
				queryClient.setQueryData(
					[...bookmarkQueryKeys.item(year, input.slug), user.id],
					null,
				);
			}
		} else {
			await saveLocalBookmark({
				...input,
				...(user?.id && { user_id: user.id }),
			});
		}
		await refresh();
	}

	async function update(
		id: string,
		updates: Partial<LocalBookmark>,
		serverId?: string,
	) {
		if (user?.id) {
			enableSync();
		}
		const saved = await updateLocalBookmark(id, {
			...updates,
			...(serverId && { serverId }),
		});
		if (!saved) {
			throw new Error("Bookmark unavailable on this device");
		}
		await refresh();
	}

	return { create, update };
}
