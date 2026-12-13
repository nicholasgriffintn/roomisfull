import { conferenceConfig } from "@roomisfull/conference";
import type { RoomData } from "~/types/conference";

export function roomBuilding(
	room: Pick<RoomData, "name" | "buildingId" | "building">,
) {
	const id = room.buildingId || room.building?.id;
	if (conferenceConfig.id === "fosdem" && (!id || id === "A")) {
		return room.name.match(/^(A[WYZ])(?=\.?\d)/i)?.[1].toUpperCase() || id;
	}
	return id;
}

export function roomsByBuilding(rooms: RoomData[]) {
	const groups = new Map<string, RoomData[]>();
	for (const room of rooms) {
		const id = roomBuilding(room) || "Other";
		const group = groups.get(id);
		if (group) {
			group.push(room);
		} else {
			groups.set(id, [room]);
		}
	}
	return groups;
}

export function buildingIds(rooms: RoomData[]) {
	return [...roomsByBuilding(rooms).keys()].sort();
}

function roomSearchKey(value: string) {
	return value.toLowerCase().replace(/[.\s-]/g, "");
}

export function searchRooms(rooms: RoomData[], query: string) {
	const key = roomSearchKey(query);
	return rooms.filter((room) =>
		[room.name, room.slug, room.displayName].some(
			(value) => value && roomSearchKey(value).includes(key),
		),
	);
}

export function validateRoomsSearch({
	year,
	day,
	building,
}: {
	year: number;
	day?: string | null;
	building?: string;
}): { year: number; day?: string | null; building?: string } {
	return {
		year: conferenceConfig.years.includes(year)
			? year
			: conferenceConfig.defaultYear,
		day: typeof day === "string" ? day : undefined,
		building: typeof building === "string" ? building.toUpperCase() : undefined,
	};
}
