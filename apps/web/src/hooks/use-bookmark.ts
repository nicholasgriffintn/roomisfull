"use client";

import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo } from "react";

import { getEventBookmark } from "~/server/functions/bookmarks";
import { usePendingBookmarks } from "~/hooks/use-pending-bookmarks";
import { useAuth } from "~/hooks/use-auth";
import { getLocalBookmarks, type LocalBookmark } from "~/lib/localStorage";
import { bookmarkQueryKeys } from "~/lib/query-keys";

type MergedBookmark = LocalBookmark & {
	existsOnServer?: boolean;
	serverId?: string;
	watch_later?: boolean | null;
	watch_status?: string | null;
	watch_progress_seconds?: number | null;
	playback_speed?: string | null;
	attended?: boolean | null;
	attended_in_person?: boolean | null;
	attended_at?: string | null;
};

export function useBookmark({ year, slug }: { year: number; slug: string }): {
	bookmark: MergedBookmark | null;
	loading: boolean;
} {
	const { user } = useAuth();
	const pending = usePendingBookmarks(year);
	const getEventBookmarkFromServer = useServerFn(getEventBookmark);

	const { data: localBookmarks, isLoading: localLoading } = useQuery({
		queryKey: bookmarkQueryKeys.local(year),
		queryFn: () => getLocalBookmarks(year),
		networkMode: "always",
		staleTime: 1000 * 60 * 5, // 5 minutes
		gcTime: 10 * 60 * 1000,
	});

	const { data: serverBookmark } = useQuery({
		queryKey: [...bookmarkQueryKeys.item(year, slug), user?.id],
		networkMode: "online",
		queryFn: async () => {
			if (!user?.id) {
				return null;
			}

			const data = await getEventBookmarkFromServer({
				signal: AbortSignal.timeout(8000),
				data: { year, slug },
			});
			return data;
		},
		enabled: !!user?.id,
		staleTime: 1000 * 60 * 5, // 5 minutes
	});

	const localBookmark = useMemo(() => {
		return localBookmarks?.find((b) => b.slug === slug);
	}, [localBookmarks, slug]);

	const mergedBookmark = useMemo((): MergedBookmark | null => {
		if (!user?.id || !pending || pending.has(`${year}_${slug}`)) {
			return localBookmark ?? null;
		}

		if (serverBookmark) {
			return {
				...(localBookmark ?? {}),
				...serverBookmark,
				serverId: serverBookmark.id,
				existsOnServer: true,
			};
		}

		if (localBookmark) {
			return {
				...localBookmark,
				existsOnServer: false,
			};
		}

		return null;
	}, [user?.id, localBookmark, serverBookmark, pending, year, slug]);

	return {
		bookmark: mergedBookmark,
		loading: localLoading,
	};
}
