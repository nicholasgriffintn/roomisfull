import { brand, conferenceConfig } from "@roomisfull/conference";
import { createFileRoute } from "@tanstack/react-router";
import { CampusDirectory } from "~/components/Room/CampusDirectory";
import { ConferenceMap } from "~/components/Room/ConferenceMap";
import { validateRoomsSearch } from "~/lib/room-building";
import { getRooms } from "~/server/functions/schedule";

import { PageHeader } from "~/components/shared/PageHeader";
import { RoomList } from "~/components/Room/RoomList";
import { generateCommonSEOTags } from "~/utils/seo-generator";
import { PageShell } from "~/components/shared/PageShell";

export const Route = createFileRoute("/rooms/")({
	component: RoomsPage,
	validateSearch: validateRoomsSearch,
	loaderDeps: ({ search: { year } }) => ({ year }),
	loader: ({ deps }) => getRooms({ data: deps }),
	head: () => ({
		meta: [
			...generateCommonSEOTags({
				title: `Rooms | ${brand.name}`,
				description: `All rooms and venues at ${conferenceConfig.name} conference. Browse events by room and location.`,
			}),
		],
	}),
	staleTime: 1000 * 60 * 5, // 5 minutes
});

function RoomsPage() {
	const { year, building } = Route.useSearch();
	const rooms = Object.values(Route.useLoaderData());
	return (
		<PageShell>
			<PageHeader heading="Rooms" year={year} />
			{conferenceConfig.id === "fosdem" && rooms.length > 0 ? (
				<CampusDirectory year={year} rooms={rooms} building={building} />
			) : (
				<>
					{conferenceConfig.map && <ConferenceMap />}
					<RoomList rooms={rooms} year={year} groupByBuilding />
				</>
			)}
		</PageShell>
	);
}
