import { Link } from "@tanstack/react-router";
import { ArrowLeft, Search } from "lucide-react";
import { useState } from "react";
import { buildingIds, roomsByBuilding, searchRooms } from "~/lib/room-building";
import type { RoomData } from "~/types/conference";
import { Input } from "~/components/ui/input";

import { CampusMap } from "./CampusMap";
import { RoomList } from "./RoomList";

type DirectoryProps = { rooms: RoomData[]; year: number; building?: string };

export function CampusDirectory({ rooms, year, building }: DirectoryProps) {
	const groups = roomsByBuilding(rooms);
	const selected = building && groups.has(building) ? building : undefined;
	return (
		<CampusBrowser
			key={selected}
			year={year}
			rooms={rooms}
			building={selected}
			groups={groups}
		/>
	);
}

function CampusBrowser({
	rooms,
	year,
	building,
	groups,
}: DirectoryProps & { groups: Map<string, RoomData[]> }) {
	const [query, setQuery] = useState("");
	const matches = searchRooms(
		building ? (groups.get(building) ?? []) : rooms,
		query,
	);

	return (
		<div className="grid gap-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:gap-8 items-start">
			<div className="md:sticky md:top-20">
				<CampusMap
					highlighted={query.trim() ? buildingIds(matches) : undefined}
					year={year}
					building={building}
					available={[...groups.keys()]}
				/>
			</div>

			<section className="space-y-3">
				<div className="flex items-center justify-between">
					<h2 className="text-xl font-semibold">
						{building ? `Building ${building}` : "Find a room"}
					</h2>
					{building ? (
						<Link
							to="/rooms"
							search={{ year, building: undefined }}
							className="inline-flex items-center gap-1 text-sm no-underline"
						>
							<ArrowLeft size={16} />
							All buildings
						</Link>
					) : (
						<span className="text-sm text-muted-foreground">
							{matches.length} {matches.length === 1 ? "room" : "rooms"}
						</span>
					)}
				</div>
				<div className="relative">
					<Search
						aria-hidden="true"
						className="absolute left-3 top-3 size-4 text-muted-foreground"
					/>
					<Input
						className="pl-9"
						type="search"
						aria-label="Search rooms"
						placeholder={
							building
								? `Search rooms in ${building}`
								: "Search by room number or name"
						}
						value={query}
						onChange={(event) => setQuery(event.target.value)}
					/>
				</div>
				<div aria-live="polite">
					<RoomList
						rooms={matches}
						year={year}
						groupByBuilding={!building && !query.trim() && matches.length > 0}
					/>
				</div>
			</section>
		</div>
	);
}
