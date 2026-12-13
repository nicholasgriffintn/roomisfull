"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import {
	changeBookmarksVisibility,
	changeYearInReviewVisibility,
} from "~/server/functions/settings";
import { sessionQueryKeys, bookmarkQueryKeys } from "~/lib/query-keys";

export function useUserSettings({ userId }: { userId: string }) {
	const queryClient = useQueryClient();
	const changeBookmarksVisibilityFromServer = useServerFn(
		changeBookmarksVisibility,
	);
	const changeYearInReviewVisibilityFromServer = useServerFn(
		changeYearInReviewVisibility,
	);

	const invalidateProfileQueries = async () => {
		await queryClient.invalidateQueries({
			queryKey: sessionQueryKeys.profile(userId),
		});
	};

	const setBookmarksVisibility = useMutation({
		mutationKey: ["changeBookmarksVisibility"],
		mutationFn: async ({ visibility }: { visibility: string }) => {
			const data = await changeBookmarksVisibilityFromServer({
				data: { visibility },
			});

			if (!data?.success) {
				throw new Error("Failed to set bookmarks visibility");
			}

			return data;
		},
		onSuccess: async () => {
			await invalidateProfileQueries();
			await queryClient.invalidateQueries({
				queryKey: bookmarkQueryKeys.userBookmarks(userId),
			});
		},
	});

	const setYearInReviewVisibility = useMutation({
		mutationKey: ["changeYearInReviewVisibility"],
		mutationFn: async ({ visibility }: { visibility: string }) => {
			const data = await changeYearInReviewVisibilityFromServer({
				data: { visibility },
			});

			if (!data?.success) {
				throw new Error("Failed to set year in review visibility");
			}

			return data;
		},
		onSuccess: async () => {
			await invalidateProfileQueries();
			await queryClient.invalidateQueries({
				predicate: (query) =>
					Array.isArray(query.queryKey) &&
					query.queryKey[0] === "public-user-stats" &&
					query.queryKey[1] === userId,
			});
			await queryClient.invalidateQueries({
				queryKey: sessionQueryKeys.publicUserStatsHistory(userId),
			});
		},
	});

	return {
		setBookmarksVisibility: setBookmarksVisibility.mutate,
		setYearInReviewVisibility: setYearInReviewVisibility.mutate,
	};
}
