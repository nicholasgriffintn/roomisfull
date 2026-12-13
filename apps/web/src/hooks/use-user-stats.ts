"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import {
	getUserStats,
	refreshUserStats,
	getUserStatsHistory,
	getPublicUserStats,
	getPublicUserStatsHistory,
} from "~/server/functions/user-stats";
import type { UserConferenceStats } from "~/server/db/schema";
import { sessionQueryKeys } from "../lib/query-keys";

export function useUserStats({
	year,
	initialData,
}: {
	year: number;
	initialData?: UserConferenceStats | null;
}) {
	const queryClient = useQueryClient();
	const fetchStats = useServerFn(getUserStats);
	const refreshStatsFn = useServerFn(refreshUserStats);

	const queryKey = ["userStats", year];

	const { data: stats, isLoading } = useQuery({
		queryKey,
		queryFn: () => fetchStats({ data: { year } }),
		initialData,
	});

	const refreshMutation = useMutation({
		mutationFn: () => refreshStatsFn({ data: { year } }),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey });
		},
	});

	return {
		stats,
		loading: isLoading,
		refresh: refreshMutation.mutateAsync,
		refreshing: refreshMutation.isPending,
	};
}

export function usePublicUserStats({
	userId,
	year,
	enabled = true,
	initialData,
}: {
	userId: string;
	year: number;
	enabled?: boolean;
	initialData?: UserConferenceStats | null;
}) {
	const fetchStats = useServerFn(getPublicUserStats);

	const { data: stats, isLoading } = useQuery({
		queryKey: sessionQueryKeys.publicUserStats(userId, year),
		queryFn: () => fetchStats({ data: { userId, year } }),
		enabled,
		initialData,
	});

	return {
		stats: stats ?? null,
		loading: isLoading,
	};
}

export function usePublicUserStatsHistory({
	userId,
	enabled = true,
}: {
	userId: string;
	enabled?: boolean;
}) {
	const fetchHistory = useServerFn(getPublicUserStatsHistory);

	const { data: history, isLoading } = useQuery({
		queryKey: sessionQueryKeys.publicUserStatsHistory(userId),
		queryFn: () => fetchHistory({ data: { userId } }),
		enabled,
	});

	return {
		history: history ?? [],
		loading: isLoading,
	};
}

export function useUserStatsHistory() {
	const fetchHistory = useServerFn(getUserStatsHistory);

	const { data: history, isLoading } = useQuery({
		queryKey: sessionQueryKeys.userStatsHisotry,
		queryFn: () => fetchHistory(),
	});

	return {
		history: history ?? [],
		loading: isLoading,
	};
}
