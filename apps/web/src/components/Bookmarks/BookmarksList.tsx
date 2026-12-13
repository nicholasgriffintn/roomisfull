import { Link } from "@tanstack/react-router";
import { useMemo } from "react";

import { LoadingState } from "~/components/shared/LoadingState";
import { EventList } from "~/components/Event/EventList";
import { TrackList } from "~/components/Track/TrackList";
import { WatchLaterList } from "~/components/WatchLater/WatchLaterList";
import type { Conference, Event } from "~/types/conference";
import { detectEventConflicts } from "~/lib/schedule";
import { sortEvents, sortTracks } from "~/lib/sorting";
import type { User } from "~/server/db/schema";
import type { Bookmark } from "~/server/db/schema";
import type { LocalBookmark } from "~/lib/localStorage";
import { EmptyStateCard } from "~/components/shared/EmptyStateCard";
import { isEvent, isTrack } from "~/lib/type-guards";
import { cn } from "~/lib/utils";
import {
	ATTENDED_FILTERS,
	ATTENDED_FILTER_LABELS,
	matchesAttendedFilter,
	type AttendedFilter,
} from "~/lib/attended-filter";

const tabBaseClass =
	"inline-flex h-10 items-center justify-center whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-all no-underline backdrop-blur-sm";
const tabActiveClass =
	"bg-secondary text-foreground shadow-lg shadow-black/5 dark:shadow-black/20 border border-white/20 dark:border-white/10";
const tabInactiveClass =
	"text-muted-foreground hover:text-foreground hover:bg-white/50 dark:hover:bg-white/5";

type BookmarkListItem = (Bookmark | LocalBookmark) & { serverId?: string };

function organizeBookmarks(bookmarks: BookmarkListItem[]) {
	const byYear = bookmarks.reduce(
		(acc, bookmark) => {
			if (!acc[bookmark.year]) {
				acc[bookmark.year] = {
					events: [],
					tracks: [],
				};
			}

			if (bookmark.type === "bookmark_event" || bookmark.type === "event") {
				acc[bookmark.year].events.push(bookmark);
			} else if (
				bookmark.type === "bookmark_track" ||
				bookmark.type === "track"
			) {
				acc[bookmark.year].tracks.push(bookmark);
			}

			return acc;
		},
		{} as Record<
			number,
			{
				events: (Bookmark | LocalBookmark)[];
				tracks: (Bookmark | LocalBookmark)[];
			}
		>,
	);

	return byYear;
}

type BookmarksListProps = {
	bookmarks?: BookmarkListItem[];
	scheduleData?: Conference;
	year: number;
	loading: boolean;
	day?: string;
	view?: string;
	tab?: "events" | "tracks" | "all" | "watch-later";
	headerActions?: React.ReactNode;
	watchLaterItems?: BookmarkListItem[];
	watchLaterLoading?: boolean;
	onUpdateBookmark?: (params: {
		id: string;
		serverId?: string;
		updates: Partial<Bookmark | LocalBookmark>;
	}) => void;
	showConflicts?: boolean;
	scheduleShowConflictIndicators?: boolean;
	defaultViewMode?: "list" | "schedule" | "calendar";
	showViewMode?: boolean;
	user?: User | null;
	title?: string;
	emptyStateTitle?: string;
	emptyStateMessage?: string;
	onCreateBookmark?: ({
		type,
		slug,
		status,
	}: {
		type: string;
		slug: string;
		status: string;
	}) => void;
	onToggleWatchLater?: (bookmarkId: string) => Promise<unknown>;
	isProfilePage?: boolean;
	attendedFilter?: AttendedFilter;
};

export function BookmarksList({
	bookmarks,
	scheduleData,
	year,
	loading,
	day,
	view,
	tab = "events",
	headerActions,
	watchLaterItems,
	watchLaterLoading,
	onUpdateBookmark,
	showConflicts = true,
	scheduleShowConflictIndicators = true,
	defaultViewMode = "calendar",
	showViewMode = true,
	user,
	title,
	emptyStateTitle = "No bookmarks yet",
	emptyStateMessage = "Start bookmarking events to see them here.",
	onCreateBookmark,
	onToggleWatchLater,
	isProfilePage = false,
	attendedFilter,
}: BookmarksListProps) {
	const isAttendedFilterActive =
		attendedFilter !== undefined && attendedFilter !== "all";
	const filteredBookmarks = useMemo(() => {
		if (!bookmarks || !isAttendedFilterActive) {
			return bookmarks;
		}
		return bookmarks.filter((bookmark) =>
			matchesAttendedFilter(bookmark, attendedFilter),
		);
	}, [bookmarks, attendedFilter, isAttendedFilterActive]);

	const organizedBookmarks = useMemo(() => {
		if (!filteredBookmarks || filteredBookmarks.length === 0) {
			return {};
		}

		return organizeBookmarks(filteredBookmarks);
	}, [filteredBookmarks]);

	const bookmarkSnapshot = useMemo(
		() =>
			bookmarks?.map((bookmark) => ({
				slug: bookmark.slug,
				status: bookmark.status,
				id: bookmark.serverId ?? bookmark.id,
				serverId: bookmark.serverId,
				watch_later:
					"watch_later" in bookmark ? (bookmark.watch_later ?? null) : null,
			})) || [],
		[bookmarks],
	);

	const { tracks, events, conflicts } = useMemo(() => {
		if (!filteredBookmarks?.length || !scheduleData) {
			return { tracks: [], events: [], conflicts: [] };
		}

		const bookmarkedEvents = organizedBookmarks[year]?.events || [];
		const bookmarkedTracks = organizedBookmarks[year]?.tracks || [];

		const formattedEvents = bookmarkedEvents
			.map((bookmark) => {
				const event = scheduleData.events[bookmark.slug];

				if (!event || !isEvent(event)) {
					return null;
				}

				return {
					...event,
					priority: "priority" in bookmark ? bookmark.priority || null : null,
				} as Event;
			})
			.filter((event): event is NonNullable<typeof event> => event !== null)
			.sort(sortEvents);

		const conflicts = showConflicts
			? detectEventConflicts(formattedEvents, year)
			: [];

		const formattedTracks = bookmarkedTracks
			.map((bookmark) => {
				const track = scheduleData.tracks[bookmark.slug];

				if (!track || !isTrack(track)) {
					return null;
				}

				return track;
			})
			.filter((track): track is NonNullable<typeof track> => track !== null)
			.sort(sortTracks);

		return { tracks: formattedTracks, events: formattedEvents, conflicts };
	}, [
		filteredBookmarks,
		scheduleData,
		year,
		organizedBookmarks,
		showConflicts,
	]);

	const days = useMemo(
		() => (scheduleData ? Object.values(scheduleData.days) : []),
		[scheduleData],
	);

	const handleSetPriority = (
		eventId: string,
		updates: { priority: number | null },
	) => {
		const bookmark = bookmarks?.find((b) => {
			const event = scheduleData?.events[b.slug];
			return event?.id === eventId;
		});

		if (bookmark && onUpdateBookmark) {
			onUpdateBookmark({
				id: bookmark.id,
				serverId: bookmark.serverId,
				updates,
			});
		}
	};

	const controls = (
		<div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
			<div className="flex flex-col gap-3">
				<div className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-background/95 backdrop-blur-md p-1 text-muted-foreground md:w-auto border border-white/20 dark:border-white/10 shadow-lg shadow-black/5 dark:shadow-black/20">
					{(
						[
							{
								value: "all",
								label: "All",
								className: "hidden md:inline-flex",
							},
							{ value: "events", label: "Events", className: "flex-1" },
							{ value: "tracks", label: "Tracks", className: "flex-1" },
							{
								value: "watch-later",
								label: "Watch Later",
								className: "flex-1",
							},
						] as const
					).map((tabOption) => (
						<Link
							key={tabOption.value}
							to="."
							resetScroll={false}
							search={(prev) => ({ ...prev, tab: tabOption.value })}
							className={cn(
								tabBaseClass,
								tabOption.className,
								tab === tabOption.value ? tabActiveClass : tabInactiveClass,
							)}
						>
							{tabOption.label}
						</Link>
					))}
				</div>
				{attendedFilter !== undefined && (
					<div className="inline-flex flex-wrap items-center gap-1">
						<span className="text-xs text-muted-foreground mr-1">
							Attended:
						</span>
						{ATTENDED_FILTERS.map((filter) => (
							<Link
								key={filter}
								to="."
								resetScroll={false}
								search={(prev) => ({
									...prev,
									attended: filter === "all" ? undefined : filter,
								})}
								className={cn(
									tabBaseClass,
									"h-8 px-2 text-xs",
									attendedFilter === filter ? tabActiveClass : tabInactiveClass,
								)}
								aria-current={attendedFilter === filter ? "true" : undefined}
							>
								{ATTENDED_FILTER_LABELS[filter]}
							</Link>
						))}
					</div>
				)}
			</div>
			{headerActions ? (
				<div className="flex w-full justify-end md:w-auto">{headerActions}</div>
			) : null}
		</div>
	);

	if (loading || !scheduleData) {
		return (
			<LoadingState
				type="spinner"
				message="Loading bookmarks..."
				variant="centered"
			/>
		);
	}

	if (!bookmarks || bookmarks.length === 0) {
		return (
			<EmptyStateCard
				title={emptyStateTitle}
				description={emptyStateMessage}
				className="my-6"
			/>
		);
	}

	if (tracks.length === 0 && events.length === 0) {
		return (
			<div className="space-y-6">
				{controls}
				{tab === "watch-later" ? (
					<WatchLaterList
						items={watchLaterItems || []}
						scheduleData={scheduleData || null}
						year={year}
						loading={watchLaterLoading}
						onToggleWatchLater={onToggleWatchLater || (async () => {})}
						onMarkAsWatched={async () => {}}
					/>
				) : (
					<EmptyStateCard
						title={
							isAttendedFilterActive && attendedFilter
								? `No ${ATTENDED_FILTER_LABELS[attendedFilter].toLowerCase()} bookmarks`
								: emptyStateTitle
						}
						description={
							isAttendedFilterActive
								? "None of your bookmarks match this attended status."
								: emptyStateMessage
						}
						actions={
							isAttendedFilterActive ? (
								<Link
									to="."
									resetScroll={false}
									search={(prev) => ({ ...prev, attended: undefined })}
									className="text-sm text-primary hover:underline"
								>
									Show all bookmarks
								</Link>
							) : undefined
						}
						className="my-6"
					/>
				)}
			</div>
		);
	}

	return (
		<>
			{bookmarks?.length ? (
				<div className="space-y-6">
					{controls}

					<div>
						{tracks.length > 0 && (
							<div
								className={cn({
									hidden: tab === "events" || tab === "watch-later",
									"pb-6": tab === "all",
								})}
							>
								<TrackList
									tracks={tracks}
									year={year}
									title={title || "Bookmarked Tracks"}
									day={day}
									user={user}
									onCreateBookmark={onCreateBookmark}
									serverBookmarks={bookmarkSnapshot}
								/>
							</div>
						)}

						{events.length > 0 && (
							<div
								className={cn(
									tab === "tracks" || tab === "watch-later" ? "hidden" : "",
								)}
							>
								<EventList
									events={events}
									year={year}
									conflicts={conflicts}
									title={title || "Bookmarked Events"}
									groupByDay={true}
									days={days}
									day={day}
									view={view}
									onSetPriority={handleSetPriority}
									scheduleShowConflictIndicators={
										scheduleShowConflictIndicators
									}
									showTrack={true}
									defaultViewMode={defaultViewMode}
									displayViewMode={showViewMode}
									user={user}
									onCreateBookmark={onCreateBookmark}
									serverBookmarks={bookmarkSnapshot}
									onToggleWatchLater={onToggleWatchLater}
									isProfilePage={isProfilePage}
								/>
							</div>
						)}

						{tab === "watch-later" && (
							<div>
								<WatchLaterList
									items={watchLaterItems || []}
									scheduleData={scheduleData || null}
									year={year}
									loading={watchLaterLoading}
									onToggleWatchLater={onToggleWatchLater || (async () => {})}
									onMarkAsWatched={async () => {}}
								/>
							</div>
						)}
					</div>
				</div>
			) : (
				<div className="text-center py-2 mb-4">
					<p>You haven't bookmarked anything yet!</p>
				</div>
			)}
		</>
	);
}
