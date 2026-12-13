import { RoomLocation } from "~/components/Room/RoomLocation";
import { roomBuilding, buildingIds } from "~/lib/room-building";
import { MessageCircle } from "lucide-react";
import { resolveUrlTemplate } from "~/lib/url";
import { conferenceConfig } from "@roomisfull/conference";
import { createFileRoute } from "@tanstack/react-router";
import { useRef } from "react";

import { constants } from "~/constants";
import { EventList } from "~/components/Event/EventList";
import { RoomPlayer } from "~/components/Room/RoomPlayer";
import { RoomStatus } from "~/components/Room/RoomStatus";
import { getAllData } from "~/server/functions/schedule";
import type { Conference, Event, RoomData } from "~/types/conference";
import { PageHeader } from "~/components/shared/PageHeader";
import { createStandardDate } from "~/lib/dateTime";
import { useAuth } from "~/hooks/use-auth";
import { useMutateBookmark } from "~/hooks/use-mutate-bookmark";
import { EmptyStateCard } from "~/components/shared/EmptyStateCard";
import { getBookmarkSnapshot } from "~/lib/bookmark-snapshot";
import { isEvent } from "~/lib/type-guards";
import { generateCommonSEOTags } from "~/utils/seo-generator";
import { PageShell } from "~/components/shared/PageShell";
import { resolveTodayDayId } from "~/lib/dateTime";

export const Route = createFileRoute("/rooms/$roomId")({
	component: RoomPage,
	validateSearch: ({
		year,
		day,
		sortFavourites,
	}: {
		year: number;
		day?: string;
		sortFavourites?: string;
	}) => ({
		year:
			(constants.AVAILABLE_YEARS.includes(year) && year) ||
			constants.DEFAULT_YEAR,
		day: day || undefined,
		sortFavourites: sortFavourites || undefined,
	}),
	loaderDeps: ({ search: { year, day, sortFavourites } }) => ({
		year,
		day,
		sortFavourites,
	}),
	loader: async ({ params, deps: { year, day } }) => {
		const data = (await getAllData({ data: { year } })) as Conference;

		let room: RoomData | undefined;
		if (data.rooms[params.roomId]) {
			room = data.rooms[params.roomId];
		} else {
			const roomBySlug = Object.values(data.rooms).find(
				(room) => room.slug === params.roomId,
			);
			if (roomBySlug) {
				room = roomBySlug;
			}
		}

		let roomEvents: Event[] = [];
		if (room?.name) {
			roomEvents = Object.values(data.events).filter(
				(event): event is Event => isEvent(event) && event.room === room.name,
			);
		}

		const days = Object.values(data.days);

		const serverBookmarks = await getBookmarkSnapshot(year);

		return {
			buildings: buildingIds(Object.values(data.rooms)),
			schedule: { room, roomEvents, conference: data.conference, days },
			year,
			day,
			serverBookmarks,
		};
	},
	head: ({ loaderData }) => ({
		meta: [
			...generateCommonSEOTags({
				title: `${loaderData?.schedule.room?.name} | Room | ${conferenceConfig.name} ${loaderData?.year}`,
				description: `Events in ${loaderData?.schedule.room?.name} at ${conferenceConfig.name} ${loaderData?.year}. Building ${loaderData?.schedule.room ? roomBuilding(loaderData.schedule.room) : ""}.`,
			}),
		],
	}),
	staleTime: 1000 * 60 * 5, // 5 minutes
});

function RoomPage() {
	const { buildings, schedule, day, year, serverBookmarks } =
		Route.useLoaderData();
	const { sortFavourites } = Route.useSearch();
	const navigate = Route.useNavigate();
	const resolvedDay = day ?? resolveTodayDayId(schedule?.days);

	const { user } = useAuth();
	const { create: createBookmark } = useMutateBookmark({ year });
	const onCreateBookmark = async (bookmark: any) => {
		await createBookmark(bookmark);
	};
	const handleSortFavouritesChange = (checked: boolean) => {
		navigate({
			search: (prev) => ({
				...prev,
				sortFavourites: checked ? "true" : undefined,
			}),
		});
	};

	const videoRef = useRef<HTMLVideoElement>(null);

	const roomEvents = schedule.roomEvents;
	const roomInfo = schedule.room;
	const conference = schedule.conference;
	const days = schedule.days;

	const now = createStandardDate(new Date());
	const conferenceStart = createStandardDate(conference.start);
	const conferenceEnd = createStandardDate(conference.end);
	conferenceEnd.setHours(23, 59, 59, 999);
	const isConferenceRunning = now >= conferenceStart && now <= conferenceEnd;

	if (!roomInfo) {
		return (
			<PageShell>
				<PageHeader heading="Room not found" />
				<EmptyStateCard
					title="Whoops!"
					description="We couldn't find this room. It may have changed or the link is incorrect."
				/>
			</PageShell>
		);
	}

	const building = roomBuilding(roomInfo);
	const chat = constants.CHAT_LINK && (
		<a
			className="inline-flex items-center gap-1.5 py-1 text-sm text-muted-foreground hover:text-foreground no-underline"
			href={resolveUrlTemplate(constants.CHAT_LINK, {
				ROOM_ID: roomInfo.slug,
			})}
			target="_blank"
			rel="noopener noreferrer"
		>
			<MessageCircle size={15} aria-hidden="true" />
			Join Chat
		</a>
	);
	return (
		<PageShell>
			<PageHeader
				heading={`Room ${roomInfo.displayName || roomInfo.name || roomInfo.slug}`}
				metadata={[
					...(roomInfo.capacity !== undefined
						? [{ text: `${roomInfo.capacity} seats` }]
						: []),
					...(building
						? [
								{
									text: `Building ${building}`,
									href: conferenceConfig.map ? "/rooms" : undefined,
									search: { year, building },
								},
							]
						: []),
					{
						text: `${roomInfo.eventCount} events`,
					},
				]}
				breadcrumbs={[{ title: "Rooms", href: "/rooms" }]}
				year={year}
			/>

			<div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
				<div className="md:col-span-2">
					<RoomPlayer roomId={roomInfo.slug} videoRef={videoRef} />
				</div>

				<aside className="space-y-4">
					{constants.ROOMS_API ? (
						<RoomStatus roomId={roomInfo.name} isRunning={isConferenceRunning}>
							{chat}
						</RoomStatus>
					) : (
						chat
					)}
					<RoomLocation year={year} building={building} buildings={buildings} />
				</aside>
			</div>
			<div>
				<EventList
					events={roomEvents}
					year={year}
					title={`Events in ${roomInfo?.name || roomInfo.slug}`}
					defaultViewMode="list"
					displayViewMode={false}
					groupByDay={true}
					days={days}
					day={resolvedDay}
					sortFavourites={sortFavourites}
					onSortFavouritesChange={handleSortFavouritesChange}
					user={user}
					onCreateBookmark={onCreateBookmark}
					displaySortByFavourites={true}
					serverBookmarks={serverBookmarks}
				/>
			</div>
		</PageShell>
	);
}
