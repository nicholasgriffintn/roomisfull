"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import {
	toggleWatchLater,
	updateWatchProgress,
	markAsWatched,
	setPlaybackSpeed,
} from "~/server/functions/watch-later";
import { useAuth } from "~/hooks/use-auth";
import {
	enableSync,
	findLocalBookmark,
	updateLocalBookmark,
} from "~/lib/localStorage";
import { bookmarkQueryKeys } from "~/lib/query-keys";

export function useWatchLater({ year }: { year: number }) {
	const queryClient = useQueryClient();
	const { user } = useAuth();
	const toggleWatchLaterFn = useServerFn(toggleWatchLater);
	const updateProgressFn = useServerFn(updateWatchProgress);
	const markWatchedFn = useServerFn(markAsWatched);
	const setSpeedFn = useServerFn(setPlaybackSpeed);

	const localBookmarksKey = bookmarkQueryKeys.local(year);

	const invalidateBookmarkQueries = async () => {
		await queryClient.invalidateQueries({
			predicate: (query) =>
				Array.isArray(query.queryKey) &&
				query.queryKey[0] === "bookmarks" &&
				query.queryKey[1] === year,
		});
		await queryClient.invalidateQueries({ queryKey: localBookmarksKey });
		window.dispatchEvent(new Event("bookmark-change"));
	};

	const toggleMutation = useMutation({
		mutationFn: async (bookmarkId: string) => {
			const localBookmark = await findLocalBookmark(year, bookmarkId);

			if (localBookmark) {
				if (user?.id) {
					enableSync();
				}
				const watchLater = localBookmark.watch_later !== true;
				const saved = await updateLocalBookmark(localBookmark.id, {
					watch_later: watchLater,
				});
				if (!saved) {
					throw new Error("Bookmark unavailable on this device");
				}
				return watchLater;
			}

			const result = await toggleWatchLaterFn({
				data: { bookmarkId },
			});
			if (result && !result.success) {
				throw new Error(result.error);
			}
			return result?.data ?? null;
		},
		onSuccess: invalidateBookmarkQueries,
	});

	const updateProgressMutation = useMutation({
		mutationFn: ({
			bookmarkId,
			progressSeconds,
			playbackSpeed,
		}: {
			bookmarkId: string;
			progressSeconds: number;
			playbackSpeed?: string;
		}) =>
			updateProgressFn({
				data: { bookmarkId, progressSeconds, playbackSpeed },
			}),
		onSuccess: () => {
			void queryClient.invalidateQueries({
				predicate: (query) =>
					Array.isArray(query.queryKey) &&
					query.queryKey[0] === "bookmarks" &&
					query.queryKey[1] === year,
			});
		},
	});

	const markWatchedMutation = useMutation({
		mutationFn: async (bookmarkId: string) => {
			const localBookmark = await findLocalBookmark(year, bookmarkId);

			if (localBookmark) {
				if (user?.id) {
					enableSync();
				}
				const saved = await updateLocalBookmark(localBookmark.id, {
					watch_status: "watched",
					last_watched_at: new Date().toISOString(),
				});
				if (!saved) {
					throw new Error("Bookmark unavailable on this device");
				}
				return true;
			}

			const result = await markWatchedFn({ data: { bookmarkId } });
			if (result && !result.success) {
				throw new Error(result.error);
			}
			return result?.data ?? null;
		},
		onSuccess: invalidateBookmarkQueries,
	});

	const setSpeedMutation = useMutation({
		mutationFn: ({
			bookmarkId,
			speed,
		}: {
			bookmarkId: string;
			speed: string;
		}) => setSpeedFn({ data: { bookmarkId, speed } }),
		onSuccess: () => {
			void queryClient.invalidateQueries({
				predicate: (query) =>
					Array.isArray(query.queryKey) &&
					query.queryKey[0] === "bookmarks" &&
					query.queryKey[1] === year,
			});
		},
	});

	return {
		toggle: toggleMutation.mutateAsync,
		toggleLoading: toggleMutation.isPending,
		updateProgress: updateProgressMutation.mutateAsync,
		markAsWatched: markWatchedMutation.mutateAsync,
		setPlaybackSpeed: setSpeedMutation.mutateAsync,
	};
}
