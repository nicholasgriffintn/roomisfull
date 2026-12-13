"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import {
	markEventAttended,
	unmarkEventAttended,
} from "~/server/functions/user-stats";
import { useAuth } from "~/hooks/use-auth";
import {
	enableSync,
	findLocalBookmark,
	updateLocalBookmark,
} from "~/lib/localStorage";
import { bookmarkQueryKeys, sessionQueryKeys } from "~/lib/query-keys";

export function useAttendance({ year }: { year: number }) {
	const queryClient = useQueryClient();
	const { user } = useAuth();
	const markAttendedFn = useServerFn(markEventAttended);
	const unmarkAttendedFn = useServerFn(unmarkEventAttended);

	const invalidateAttendanceQueries = async () => {
		await queryClient.invalidateQueries({
			predicate: (query) =>
				Array.isArray(query.queryKey) &&
				query.queryKey[0] === "bookmarks" &&
				query.queryKey[1] === year,
		});
		await queryClient.invalidateQueries({
			queryKey: bookmarkQueryKeys.local(year),
		});
		await queryClient.invalidateQueries({
			queryKey: sessionQueryKeys.userStats,
			exact: false,
		});
		window.dispatchEvent(new Event("bookmark-change"));
	};

	const markAttendedMutation = useMutation({
		mutationFn: async ({
			bookmarkId,
			inPerson,
		}: {
			bookmarkId: string;
			inPerson?: boolean;
		}) => {
			const localBookmark = await findLocalBookmark(year, bookmarkId);

			if (localBookmark) {
				if (user?.id) {
					enableSync();
				}
				const saved = await updateLocalBookmark(localBookmark.id, {
					attended: true,
					attended_at: new Date().toISOString(),
					attended_in_person: inPerson ?? false,
				});
				if (!saved) {
					throw new Error("Bookmark unavailable on this device");
				}
				return true;
			}

			const result = await markAttendedFn({
				data: { bookmarkId, inPerson },
			});
			if (result && !result.success) {
				throw new Error(result.error);
			}
			return result?.data ?? null;
		},
		onSuccess: invalidateAttendanceQueries,
	});

	const unmarkAttendedMutation = useMutation({
		mutationFn: async (bookmarkId: string) => {
			const localBookmark = await findLocalBookmark(year, bookmarkId);

			if (localBookmark) {
				if (user?.id) {
					enableSync();
				}
				const saved = await updateLocalBookmark(localBookmark.id, {
					attended: false,
					attended_at: null,
					attended_in_person: false,
				});
				if (!saved) {
					throw new Error("Bookmark unavailable on this device");
				}
				return true;
			}

			const result = await unmarkAttendedFn({ data: { bookmarkId } });
			if (result && !result.success) {
				throw new Error(result.error);
			}
			return result?.data ?? null;
		},
		onSuccess: invalidateAttendanceQueries,
	});

	return {
		markAttended: markAttendedMutation.mutateAsync,
		markAttendedLoading: markAttendedMutation.isPending,
		unmarkAttended: unmarkAttendedMutation.mutateAsync,
		unmarkAttendedLoading: unmarkAttendedMutation.isPending,
	};
}
