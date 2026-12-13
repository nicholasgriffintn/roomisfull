"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo } from "react";

import { getBookmarks } from "~/server/functions/bookmarks";
import { usePendingBookmarks } from "~/hooks/use-pending-bookmarks";
import { useAuth } from "~/hooks/use-auth";
import {
	getServerBookmarkFields,
	reconcileBookmarks,
} from "~/lib/reconcile-bookmarks";
import { getLocalBookmarks, type LocalBookmark } from "~/lib/localStorage";
import type { Bookmark } from "~/server/db/schema";
import { bookmarkQueryKeys } from "~/lib/query-keys";

type MergedBookmark = LocalBookmark & {
	existsOnServer?: boolean;
	serverId?: string;
};

export function useBookmarks({
	year,
	localOnly = false,
	initialServerBookmarks,
}: {
	year: number;
	localOnly?: boolean;
	initialServerBookmarks?: Bookmark[];
}): {
	bookmarks: MergedBookmark[];
	loading: boolean;
} {
	const { user } = useAuth();
	const pending = usePendingBookmarks(year);
	const userId = user?.id;
	const queryClient = useQueryClient();

	const getBookmarksFromServer = useServerFn(getBookmarks);

	const localQueryKey = useMemo(() => bookmarkQueryKeys.local(year), [year]);
	const serverQueryKey = useMemo(
		() => bookmarkQueryKeys.list(year, userId),
		[year, userId],
	);

	const { data: localBookmarks, isLoading: localLoading } = useQuery({
		queryKey: localQueryKey,
		queryFn: () => getLocalBookmarks(year),
		networkMode: "always",
		staleTime: 1000 * 60 * 5, // 5 minutes
		gcTime: 10 * 60 * 1000,
	});

	const {
		data: snapshot,
		isError: serverError,
		isFetchedAfterMount: serverFetchedAfterMount,
		dataUpdatedAt: serverUpdatedAt,
	} = useQuery({
		queryKey: serverQueryKey,
		networkMode: "online",
		queryFn: async () => {
			if (!userId) {
				return [];
			}

			const data = await getBookmarksFromServer({
				signal: AbortSignal.timeout(8000),
				data: { year, status: "favourited", expectedUserId: userId },
			});

			return data;
		},
		enabled: !!userId && !localOnly,
		staleTime: 5 * 60 * 1000, // 5 minutes
		initialData:
			userId &&
			initialServerBookmarks?.length &&
			initialServerBookmarks.every((bookmark) => bookmark.user_id === userId)
				? initialServerBookmarks
				: undefined,
	});

	const serverBookmarks = useMemo(
		() =>
			!serverError && pending
				? snapshot?.filter(
						(bookmark) => !pending.has(`${year}_${bookmark.slug}`),
					)
				: undefined,
		[pending, snapshot, year, serverError],
	);

	const mergedBookmarks = useMemo(() => {
		if (localOnly) {
			return localBookmarks || [];
		}

		if (!userId) {
			return localBookmarks || [];
		}

		if (!localBookmarks && !serverBookmarks) {
			return [];
		}

		if (!serverBookmarks) {
			return localBookmarks || [];
		}
		if (!localBookmarks) {
			return serverBookmarks || [];
		}

		const serverMap = new Map(serverBookmarks.map((b) => [b.slug, b]));
		const localMap = new Map(localBookmarks.map((b) => [b.slug, b]));

		const merged = localBookmarks.map((local) => {
			const serverBookmark = serverMap.get(local.slug);

			// Server bookmarks are filtered to exclude pending local changes, so
			// server fields (watch later, attended, progress) win here. Local
			// values only survive while a sync for this bookmark is pending.
			if (!serverBookmark) {
				return {
					...local,
					serverId: local.serverId,
					existsOnServer: false,
				};
			}

			return {
				...local,
				...getServerBookmarkFields(serverBookmark),
				type: serverBookmark.type,
				status: serverBookmark.status,
				serverId: serverBookmark.id,
				existsOnServer: true,
			};
		});

		for (const serverBookmark of serverBookmarks) {
			if (!localMap.has(serverBookmark.slug)) {
				merged.push({
					...serverBookmark,
					id: `${serverBookmark.year}_${serverBookmark.slug}`,
					created_at: new Date().toISOString(),
					serverId: serverBookmark.id,
					existsOnServer: true,
					watch_later: serverBookmark.watch_later ?? null,
					priority: serverBookmark.priority ?? null,
				});
			}
		}

		return merged;
	}, [localOnly, userId, localBookmarks, serverBookmarks]);

	useEffect(() => {
		if (
			localOnly ||
			!userId ||
			!serverBookmarks ||
			!localBookmarks ||
			!pending
		) {
			return;
		}
		void reconcileBookmarks(
			localBookmarks,
			serverBookmarks,
			pending,
			serverFetchedAfterMount ? serverUpdatedAt : 0,
			userId,
		).then((changed) => {
			if (changed) {
				void queryClient.invalidateQueries({
					queryKey: localQueryKey,
					exact: true,
				});
			}
		});
	}, [
		localOnly,
		userId,
		serverBookmarks,
		localBookmarks,
		pending,
		serverFetchedAfterMount,
		serverUpdatedAt,
		queryClient,
		localQueryKey,
	]);

	return {
		bookmarks: mergedBookmarks,
		loading: localLoading,
	};
}
