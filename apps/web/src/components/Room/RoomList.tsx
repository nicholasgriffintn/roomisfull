import { conferenceConfig } from "@roomisfull/conference";
import { roomBuilding, roomsByBuilding } from "~/lib/room-building";
import { Link } from "@tanstack/react-router";

import type { RoomData } from "~/types/conference";
import { sortRooms } from "~/lib/sorting";
import { buildRoomLink } from "~/lib/link-builder";
import { ChevronRight } from "lucide-react";
import { EmptyStateCard } from "~/components/shared/EmptyStateCard";
import { ListContainer } from "~/components/shared/ListContainer";

type RoomListProps = {
	rooms: RoomData[];
	year: number;
	title?: string;
	groupByBuilding?: boolean;
};

type RoomListItemProps = {
	year: number;
	room: RoomData;
	showBuilding?: boolean;
};

function RoomListItem({ year, room, showBuilding }: RoomListItemProps) {
	return (
		<Link
			{...buildRoomLink(room.slug, { year })}
			className="flex w-full items-center justify-between gap-3 p-3 no-underline hover:bg-muted focus-visible:bg-muted"
		>
			<span className="flex flex-col gap-1">
				<span className="font-semibold">{room.displayName || room.name}</span>
				<span className="text-sm text-muted-foreground">
					{showBuilding &&
						roomBuilding(room) &&
						`Building ${roomBuilding(room)} · `}
					{room.eventCount} {room.eventCount === 1 ? "event" : "events"}
					{room.capacity !== undefined && ` · ${room.capacity} seats`}
				</span>
			</span>
			<ChevronRight
				aria-hidden="true"
				className="size-4 shrink-0 text-muted-foreground"
			/>
		</Link>
	);
}

export function RoomList({
	rooms,
	year,
	title,
	groupByBuilding = false,
}: RoomListProps) {
	if (groupByBuilding) {
		const groups = roomsByBuilding(rooms);
		const sortedBuildings = [...groups.keys()].sort((a, b) => {
			if (a === "Other") {
				return 1;
			}
			if (b === "Other") {
				return -1;
			}
			return a.localeCompare(b);
		});

		return (
			<section>
				{title && (
					<div className="flex justify-between items-center mb-4">
						<h2 className="text-xl font-semibold text-foreground">{title}</h2>
					</div>
				)}
				<div className="space-y-8">
					{sortedBuildings.map((buildingId) => {
						const buildingRooms = (groups.get(buildingId) ?? []).sort((a, b) =>
							a.name.localeCompare(b.name),
						);

						return (
							<div key={buildingId} className="space-y-2">
								<div className="text-lg font-semibold text-foreground">
									{conferenceConfig.id === "fosdem" &&
									buildingId !== "Other" ? (
										<Link
											className="no-underline"
											to="/rooms"
											search={{ year, building: buildingId }}
										>
											Building {buildingId}
										</Link>
									) : (
										`Building ${buildingId}`
									)}
									<span className="text-sm font-normal text-muted-foreground ml-2">
										{buildingRooms.length}{" "}
										{buildingRooms.length === 1 ? "room" : "rooms"}
									</span>
								</div>
								<ListContainer className="room-list">
									{buildingRooms.map((room) => (
										<li key={room.slug}>
											<RoomListItem year={year} room={room} />
										</li>
									))}
								</ListContainer>
							</div>
						);
					})}
				</div>
			</section>
		);
	}

	const sortedRooms = [...rooms].sort(sortRooms);

	return (
		<section>
			{title && (
				<div className="flex justify-between items-center mb-4">
					<h2 className="text-xl font-semibold text-foreground">{title}</h2>
				</div>
			)}
			{sortedRooms?.length > 0 ? (
				<ListContainer className="room-list">
					{sortedRooms.map((room) => (
						<li key={room.slug}>
							<RoomListItem showBuilding year={year} room={room} />
						</li>
					))}
				</ListContainer>
			) : (
				<EmptyStateCard
					title="No rooms found"
					description="Try adjusting your filters or check back later for room updates."
					className="my-4"
				/>
			)}
		</section>
	);
}
