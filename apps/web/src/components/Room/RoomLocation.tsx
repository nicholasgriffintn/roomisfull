import { conferenceConfig } from "@roomisfull/conference";

import { campusBuildings } from "~/conferences/fosdem/campus";
import { CampusMap } from "./CampusMap";

export function RoomLocation({
	year,
	building,
	buildings,
}: {
	year: number;
	building?: string;
	buildings: string[];
}) {
	if (
		conferenceConfig.id !== "fosdem" ||
		!building ||
		!campusBuildings.some((item) => item.id === building)
	) {
		return null;
	}
	return (
		<CampusMap
			compact
			key={building}
			year={year}
			building={building}
			available={buildings}
		/>
	);
}
