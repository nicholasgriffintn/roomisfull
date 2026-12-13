"use client";

import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";

import { Icons } from "~/components/shared/Icons";
import { Badge } from "~/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { useBookmarks } from "~/hooks/use-bookmarks";
import { useConferenceData } from "~/hooks/use-conference-data";
import { formatDate, getEventDateTime } from "~/lib/dateTime";
import { buildEventLink } from "~/lib/link-builder";
import {
	buildDemoNextUpSchedule,
	getBookmarkedEventsToday,
	getNextUp,
} from "~/lib/next-up";
import { cn } from "~/lib/utils";

function formatUntil(start: Date, now: Date): string {
	const diffMs = start.getTime() - now.getTime();
	if (diffMs <= 0) {
		return "now";
	}
	const minutes = Math.floor(diffMs / 60000);
	if (minutes < 60) {
		return `in ${minutes}m`;
	}
	const hours = Math.floor(minutes / 60);
	const remainingMinutes = minutes % 60;
	if (hours < 24) {
		return remainingMinutes > 0
			? `in ${hours}h ${remainingMinutes}m`
			: `in ${hours}h`;
	}
	const days = Math.floor(hours / 24);
	return `in ${days}d`;
}

export function NextUpCard({
	year,
	test = false,
}: {
	year: number;
	test?: boolean;
}) {
	const demo = test && import.meta.env.DEV;
	const { bookmarks, loading: bookmarksLoading } = useBookmarks({ year });
	const { scheduleData } = useConferenceData({ year, enabled: !demo });
	const [demoBase] = useState(() => new Date());
	const [now, setNow] = useState(() => new Date());

	useEffect(() => {
		const timer = window.setInterval(() => setNow(new Date()), 60000);
		return () => window.clearInterval(timer);
	}, []);

	const demoSchedule = useMemo(
		() => (demo ? buildDemoNextUpSchedule(demoBase) : null),
		[demo, demoBase],
	);
	const effectiveScheduleData = demo
		? demoSchedule?.scheduleData
		: scheduleData;
	const effectiveBookmarks = demo ? (demoSchedule?.bookmarks ?? []) : bookmarks;

	const nextUp = useMemo(() => {
		if (!effectiveScheduleData || effectiveBookmarks.length === 0) {
			return null;
		}
		return getNextUp(effectiveScheduleData, effectiveBookmarks, now);
	}, [effectiveScheduleData, effectiveBookmarks, now]);

	const todayCount = useMemo(() => {
		if (!effectiveScheduleData || effectiveBookmarks.length === 0) {
			return 0;
		}
		return getBookmarkedEventsToday(
			effectiveScheduleData,
			effectiveBookmarks,
			now,
		).length;
	}, [effectiveScheduleData, effectiveBookmarks, now]);

	useEffect(() => {
		if (demo) {
			return;
		}
		const nav = navigator as Navigator & {
			setAppBadge?: (count?: number) => Promise<void>;
			clearAppBadge?: () => Promise<void>;
		};
		if (todayCount > 0) {
			void nav.setAppBadge?.(todayCount).catch(() => undefined);
		} else {
			void nav.clearAppBadge?.().catch(() => undefined);
		}
	}, [demo, todayCount]);

	if (!demo && (bookmarksLoading || !effectiveScheduleData || !nextUp)) {
		return null;
	}
	if (!effectiveScheduleData || !nextUp) {
		return null;
	}
	const { current, next } = nextUp;
	if (current.length === 0 && !next) {
		return null;
	}

	const nextStart = next
		? getEventDateTime(next, effectiveScheduleData.conference)
		: null;

	const rowClassName =
		"flex items-center justify-between gap-3 rounded-lg border p-3 hover:bg-muted/50";
	const renderRow = (
		slug: string,
		title: string,
		detail: string,
		right: React.ReactNode,
	) => {
		const content = (
			<>
				<span className="min-w-0">
					<span className="block truncate font-medium">{title}</span>
					<span className="block text-sm text-muted-foreground">{detail}</span>
				</span>
				{right}
			</>
		);
		return demo ? (
			<div key={slug} className={cn(rowClassName, "cursor-default")}>
				{content}
			</div>
		) : (
			<Link
				key={slug}
				{...buildEventLink(slug, { year })}
				className={cn(rowClassName, "no-underline")}
			>
				{content}
			</Link>
		);
	};

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					<Icons.clock className="h-5 w-5" aria-hidden />
					Your schedule
					{demo && <Badge variant="outline">Demo</Badge>}
					{todayCount > 0 && (
						<Badge variant="secondary">{todayCount} today</Badge>
					)}
				</CardTitle>
			</CardHeader>
			<CardContent className="space-y-4">
				{current.length > 0 && (
					<div className="space-y-2">
						<p className="text-sm font-medium">Live now</p>
						{current.map((event) =>
							renderRow(
								event.id,
								event.title,
								event.room,
								<Badge className="shrink-0">Live</Badge>,
							),
						)}
					</div>
				)}
				{next && nextStart && (
					<div className="space-y-2">
						<p className="text-sm font-medium">Up next for you</p>
						{renderRow(
							next.id,
							next.title,
							`${next.room} · ${formatDate(nextStart)}`,
							<Badge variant="outline" className="shrink-0 tabular-nums">
								{formatUntil(nextStart, now)}
							</Badge>,
						)}
					</div>
				)}
			</CardContent>
		</Card>
	);
}
