import { getTrackRooms } from "~/lib/tracks";
import type React from "react";
import { useMemo } from "react";
import type { Track } from "~/types/conference";
import { ItemActions } from "~/components/shared/ItemActions";
import { useTrackList } from "~/hooks/use-item-list";
import { groupTracksByDay } from "~/lib/grouping";
import type { User } from "~/server/db/schema";
import { EmptyStateCard } from "~/components/shared/EmptyStateCard";
import { Icons } from "~/components/shared/Icons";
import { Link } from "@tanstack/react-router";
import { buildTrackLink } from "~/lib/link-builder";
import { ItemListContainer } from "~/components/shared/ItemListContainer";
import { ListContainer } from "~/components/shared/ListContainer";
import type { BookmarkSnapshot } from "~/lib/type-guards";
import { useRoomStatuses } from "~/hooks/use-room-statuses";
import type { RoomStatusBatchResult } from "~/server/functions/room-status";
import { RoomStatusIndicator } from "~/components/shared/RoomStatusIndicator";

type TrackListProps = {
	tracks: Track[];
	year: number;
	title?: string;
	groupByDay?: boolean;
	days?: Array<{ id: string; name: string }>;
	day?: string;
	sortFavourites?: string;
	onSortFavouritesChange?: (checked: boolean) => void;
	user?: User | null;
	onCreateBookmark?: ({
		type,
		slug,
		status,
	}: {
		type: string;
		slug: string;
		status: string;
	}) => void;
	displaySortByFavourites?: boolean;
	serverBookmarks?: BookmarkSnapshot[];
};

type TrackListItemProps = {
	year: number;
	track: Track;
	bookmarksLoading: boolean;
	statusByRoom: ReadonlyMap<string, RoomStatusBatchResult>;
	user?: User | null;
	onCreateBookmark?: ({
		type,
		slug,
		status,
	}: {
		type: string;
		slug: string;
		status: string;
	}) => void;
};

function TrackListItem({
	year,
	track,
	bookmarksLoading,
	statusByRoom,
	onCreateBookmark,
}: TrackListItemProps) {
	const layoutClass =
		"flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3";
	const metaBadges: {
		key: string;
		label: string;
		icon: React.ReactNode;
		status?: RoomStatusBatchResult["state"];
	}[] = [
		...getTrackRooms(track).map((room) => ({
			key: `room-${room}`,
			label: room,
			icon: <Icons.mapPin className="h-3.5 w-3.5" />,
			status: statusByRoom.get(room)?.state ?? "unknown",
		})),
		{
			key: "events",
			label: `${track.eventCount} events`,
			icon: <Icons.list className="h-3.5 w-3.5" />,
		},
		track.type
			? {
					key: "type",
					label: track.type,
					icon: <Icons.calendar className="h-3.5 w-3.5" />,
				}
			: null,
	].filter((meta) => meta !== null);

	return (
		<div className="relative py-4 px-3 sm:px-4 hover:bg-muted/40 transition-colors">
			<div className={layoutClass}>
				<div className="flex flex-1 flex-col gap-2 min-w-0">
					<div className="font-semibold leading-tight text-base">
						<Link
							{...buildTrackLink(track.id, {
								year: Number.isFinite(year) ? year : undefined,
							})}
							className="no-underline hover:underline"
						>
							{track.color && (
								<span
									aria-hidden="true"
									className="mr-2 inline-block size-2.5 rounded-full"
									style={{ backgroundColor: track.color }}
								/>
							)}
							{track.name}
						</Link>
					</div>
					<div className="flex flex-wrap gap-2">
						{metaBadges.map((meta) => (
							<div key={meta.key} className="flex items-center gap-1 text-xs">
								{meta.icon}
								<span className="truncate">{meta.label}</span>
								{meta.status && <RoomStatusIndicator state={meta.status} />}
							</div>
						))}
					</div>
				</div>
				<ItemActions
					item={track}
					year={year}
					type="track"
					bookmarksLoading={bookmarksLoading}
					className="pt-1 lg:pt-0 lg:pl-6"
					onCreateBookmark={onCreateBookmark}
				/>
			</div>
		</div>
	);
}

type TrackListContentProps = {
	tracks: Track[];
	year: number;
	user?: User | null;
	sortByFavourites?: boolean;
	onCreateBookmark?: ({
		type,
		slug,
		status,
	}: {
		type: string;
		slug: string;
		status: string;
	}) => void;
	serverBookmarks?: BookmarkSnapshot[];
};

function TrackListContent({
	tracks,
	year,
	user,
	sortByFavourites = false,
	onCreateBookmark,
	serverBookmarks,
}: TrackListContentProps) {
	const { items: sortedTracks, bookmarksLoading } = useTrackList({
		items: tracks,
		year,
		sortByFavourites,
		serverBookmarks,
	});
	const roomNames = useMemo(
		() =>
			Array.from(
				new Set(
					sortedTracks
						.flatMap((track) => getTrackRooms(track))
						.filter((room): room is string => Boolean(room)),
				),
			),
		[sortedTracks],
	);
	const { statusByRoom } = useRoomStatuses(roomNames);

	return (
		<>
			{sortedTracks?.length > 0 ? (
				<ListContainer className="track-list">
					{sortedTracks.map((track) => (
						<li key={track.id}>
							<TrackListItem
								year={year}
								track={track}
								bookmarksLoading={bookmarksLoading}
								statusByRoom={statusByRoom}
								user={user}
								onCreateBookmark={onCreateBookmark}
							/>
						</li>
					))}
				</ListContainer>
			) : (
				<EmptyStateCard
					title="No tracks to show"
					description="Try another day or browse all tracks from the home page."
					className="my-4"
				/>
			)}
		</>
	);
}

export function TrackList({
	tracks,
	year,
	title,
	groupByDay = false,
	days,
	day,
	sortFavourites,
	user,
	onCreateBookmark,
	displaySortByFavourites = false,
	onSortFavouritesChange,
	serverBookmarks,
}: TrackListProps) {
	const sortByFavourites = sortFavourites === "true";

	return (
		<ItemListContainer
			items={tracks}
			title={title}
			groupByDay={groupByDay}
			days={days}
			currentDay={day}
			getDayId={(track) => track.day}
			groupItemsByDay={groupTracksByDay}
			displaySortByFavourites={displaySortByFavourites}
			sortByFavourites={sortByFavourites}
			onSortChange={onSortFavouritesChange}
			emptyStateTitle="No tracks to show"
			emptyStateMessage="Try another day or browse all tracks from the home page."
			renderList={(tracksToRender, { sortByFavourites }) => (
				<TrackListContent
					tracks={tracksToRender}
					year={year}
					user={user}
					sortByFavourites={sortByFavourites}
					onCreateBookmark={onCreateBookmark}
					serverBookmarks={serverBookmarks}
				/>
			)}
		/>
	);
}
