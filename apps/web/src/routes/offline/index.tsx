import { brand, conferenceConfig } from "@roomisfull/conference";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef } from "react";

import { PageHeader } from "~/components/shared/PageHeader";
import { TypesList } from "~/components/Type/TypesList";
import { useBookmarks } from "~/hooks/use-bookmarks";
import { useConferenceData } from "~/hooks/use-conference-data";
import { useAuth } from "~/hooks/use-auth";
import { BookmarksList } from "~/components/Bookmarks/BookmarksList";
import { LoadingState } from "~/components/shared/LoadingState";
import { Button } from "~/components/ui/button";
import type { Event, Track } from "~/types/conference";
import { isEvent, isTrack } from "~/lib/type-guards";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "~/components/ui/card";
import { Badge } from "~/components/ui/badge";
import { constants } from "~/constants";
import { generateCommonSEOTags } from "~/utils/seo-generator";
import { PageShell } from "~/components/shared/PageShell";
import { SectionStack } from "~/components/shared/SectionStack";
import { buildHomeLink, buildBookmarksLink } from "~/lib/link-builder";
import { useOnlineStatus } from "~/hooks/use-online-status";

export const Route = createFileRoute("/offline/")({
	component: OfflinePage,
	validateSearch: ({ year }: { year: number }) => ({
		year:
			(constants.AVAILABLE_YEARS.includes(year) && year) ||
			constants.DEFAULT_YEAR,
	}),
	head: () => ({
		meta: [
			...generateCommonSEOTags({
				title: `Offline | ${brand.name}`,
				description: `You're currently offline. Browse cached content and your local bookmarks from ${conferenceConfig.name} conference.`,
			}),
		],
	}),
});

function OfflinePage() {
	const { year } = Route.useSearch();
	const isOnline = useOnlineStatus();
	const { bookmarks, loading: bookmarksLoading } = useBookmarks({
		year,
		localOnly: !isOnline,
	});
	const { user } = useAuth();

	const currentPathname =
		typeof window !== "undefined" ? window.location.pathname : "";

	const returnAttempted = useRef(false);
	useEffect(() => {
		if (!isOnline || returnAttempted.current || typeof window === "undefined") {
			return;
		}
		const from = new URLSearchParams(window.location.search).get("from");
		if (from?.startsWith("/") && !from.startsWith("/offline")) {
			returnAttempted.current = true;
			window.location.replace(from);
		}
	}, [isOnline]);

	const cachedData = useConferenceData({ year });

	const handleRetry = useCallback(() => {
		if (typeof window !== "undefined") {
			window.location.reload();
		}
	}, []);

	const getBookmarkDisplay = (bookmark: (typeof bookmarks)[number]) => {
		const isEventBookmark =
			bookmark.type === "bookmark_event" || bookmark.type === "event";
		const cachedItem = isEventBookmark
			? cachedData.scheduleData?.events?.[bookmark.slug]
			: cachedData.scheduleData?.tracks?.[bookmark.slug];

		let title: string;
		if (cachedItem) {
			if (isEventBookmark || isEvent(cachedItem)) {
				title = (cachedItem as Event).title;
			} else if (isTrack(cachedItem)) {
				title = (cachedItem as Track).name;
			} else {
				title = bookmark.slug;
			}
		} else {
			title = bookmark.slug;
		}

		const detail = cachedItem?.room
			? cachedItem.room
			: cachedData.scheduleData
				? "Not found in cached schedule"
				: `Slug: ${bookmark.slug}`;

		return {
			kindLabel:
				isEventBookmark || (cachedItem && isEvent(cachedItem))
					? "Event"
					: "Track",
			title,
			detail,
			isEvent: isEventBookmark || (cachedItem && isEvent(cachedItem)),
		};
	};

	return (
		<PageShell>
			<SectionStack>
				<PageHeader
					heading={isOnline ? "Saved schedule" : "You're Offline"}
					text={
						isOnline
							? "You're viewing the saved schedule. The requested page may be unavailable."
							: "Don't worry! You can still browse cached content and your local bookmarks."
					}
					year={year}
				/>

				<Card>
					<CardHeader>
						<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<CardTitle className="flex items-center gap-2">
								Connection Status
								<Badge variant={isOnline ? "default" : "secondary"}>
									{isOnline ? "Online" : "Offline"}
								</Badge>
							</CardTitle>
							<div className="flex flex-col sm:flex-row gap-2">
								{currentPathname !== "/offline" && (
									<Button size="sm" onClick={handleRetry}>
										{isOnline ? "Refresh Page" : "Try Again"}
									</Button>
								)}
								<Button variant="outline" size="sm" asChild>
									<Link {...buildHomeLink({ year })}>Go to Homepage</Link>
								</Button>
							</div>
						</div>
					</CardHeader>
					<CardContent>
						<p className="text-muted-foreground">
							{isOnline
								? "You're connected to a network. Sync may take longer on a weak signal."
								: "You're currently offline. The content below is from your browser's cache."}
						</p>
					</CardContent>
				</Card>

				{cachedData.scheduleData && (
					<Card>
						<CardHeader>
							<CardTitle>
								{conferenceConfig.name} {year} Schedule
							</CardTitle>
							<CardDescription>
								Browse the cached conference schedule
							</CardDescription>
						</CardHeader>
						<CardContent>
							<div className="space-y-4">
								{cachedData.scheduleData.types && (
									<TypesList types={cachedData.scheduleData.types} />
								)}
							</div>
						</CardContent>
					</Card>
				)}

				{!cachedData.loading && !cachedData.scheduleData && (
					<Card className="mb-6">
						<CardHeader>
							<CardTitle>No cached schedule yet</CardTitle>
							<CardDescription>
								Open the schedule while online to keep it available offline.
							</CardDescription>
						</CardHeader>
						<CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<p className="text-sm text-muted-foreground">
								We couldn't find locally cached conference data for this year.
								Once you're online, visit the schedule to save it for offline
								use.
							</p>
							<Button variant="outline" size="sm" onClick={handleRetry}>
								Retry now
							</Button>
						</CardContent>
					</Card>
				)}

				<Card className="mb-6">
					<CardHeader>
						<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
							<div className="space-y-2">
								<CardTitle className="flex items-center gap-2">
									Your Bookmarks
									{!user?.id && <Badge variant="outline">Local Only</Badge>}
								</CardTitle>
								<CardDescription>
									{!user?.id
										? "Your bookmarks are saved locally on this device"
										: "Your bookmarked events and tracks"}
								</CardDescription>
							</div>
							<Button asChild variant="outline" size="sm">
								<Link {...buildBookmarksLink({ year })}>
									View all bookmarks
								</Link>
							</Button>
						</div>
					</CardHeader>
					<CardContent>
						{bookmarksLoading ? (
							<LoadingState
								type="spinner"
								message="Loading bookmarks..."
								variant="centered"
							/>
						) : bookmarks && bookmarks.length > 0 ? (
							cachedData.scheduleData ? (
								<BookmarksList
									bookmarks={bookmarks}
									scheduleData={cachedData.scheduleData}
									year={year}
									loading={bookmarksLoading}
									defaultViewMode="list"
									showViewMode={false}
									showConflicts={false}
									user={user}
									emptyStateTitle="No cached bookmark details"
									emptyStateMessage="These bookmarks are saved, but their details are not in the cached schedule yet."
								/>
							) : (
								<div className="space-y-3">
									<p className="text-sm text-muted-foreground">
										Bookmark details are not in the cached schedule yet.
									</p>
									<div className="space-y-2">
										{bookmarks.map((bookmark) => {
											const display = getBookmarkDisplay(bookmark);
											return (
												<div
													key={bookmark.id}
													className="p-3 border rounded-lg bg-muted/50"
												>
													<div className="flex justify-between items-start gap-3">
														<div className="space-y-1">
															<p className="text-xs uppercase tracking-wide text-muted-foreground">
																{display.kindLabel}
															</p>
															<Link
																to={
																	display.isEvent
																		? "/event/$slug"
																		: "/track/$slug"
																}
																params={{ slug: bookmark.slug }}
																search={
																	display.isEvent
																		? { year, test: false }
																		: {
																				year,
																				day: undefined,
																				view: undefined,
																				sortFavourites: undefined,
																			}
																}
																className="font-medium no-underline hover:underline"
															>
																{display.title}
															</Link>
															<p className="text-sm text-muted-foreground">
																{display.detail}
															</p>
														</div>
														<Badge variant="outline">{bookmark.status}</Badge>
													</div>
												</div>
											);
										})}
									</div>
								</div>
							)
						) : (
							<div className="text-center py-8">
								<p className="text-muted-foreground mb-4">
									{!user?.id
										? "Bookmark events and tracks offline to see them here."
										: "No bookmarks found"}
								</p>
								{isOnline && !user?.id && (
									<Button
										variant="outline"
										onClick={() => {
											window.location.href = "/signin";
										}}
									>
										Sign in to sync bookmarks
									</Button>
								)}
							</div>
						)}
					</CardContent>
				</Card>
			</SectionStack>
		</PageShell>
	);
}
