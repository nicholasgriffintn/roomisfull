import { EventActions } from "~/components/Event/EventActions";
import {
	getEventHeaderMetadata,
	getEventMetadataJson,
} from "~/utils/event-metadata";
import { conferenceConfig } from "@roomisfull/conference";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

import { PageHeader } from "~/components/shared/PageHeader";
import {
	testLiveEvent,
	testConferenceData,
	eventPlayerTimePresets,
	testRecordingLink,
	type EventPlayerTimePresetId,
} from "~/data/test-data";
import { getAllData } from "~/server/functions/schedule";
import { EventMain } from "~/components/Event/EventMain";
import { constants } from "~/constants";
import { getEventDateTime, isEventFinished, isEventLive } from "~/lib/dateTime";
import { useBookmark } from "~/hooks/use-bookmark";
import { EmptyStateCard } from "~/components/shared/EmptyStateCard";
import { useIsClient } from "~/hooks/use-is-client";
import { getEventBookmark } from "~/server/functions/bookmarks";
import { getNotes } from "~/server/functions/notes";
import type { Note } from "~/server/db/schema";
import { generateCommonSEOTags } from "~/utils/seo-generator";
import { PageShell } from "~/components/shared/PageShell";
import { EventPlayerTestControls } from "~/components/Event/EventPlayer/EventPlayerTestControls";

type BookmarkLike = {
	status?: string;
} | null;

export function resolveFavouriteStatus({
	bookmark,
	bookmarkLoading,
}: {
	bookmark: BookmarkLike;
	bookmarkLoading: boolean;
}) {
	const hasResolvedStatus = Boolean(bookmark?.status);

	if (bookmarkLoading && !hasResolvedStatus) {
		return "loading";
	}

	return bookmark?.status ?? "unfavourited";
}

export const Route = createFileRoute("/event/$slug")({
	component: EventPage,
	validateSearch: ({ test, year }: { test: boolean; year: string }) => ({
		test: test === true,
		year:
			(constants.AVAILABLE_YEARS.includes(Number(year)) && Number(year)) ||
			constants.DEFAULT_YEAR,
	}),
	loaderDeps: ({ search: { test, year } }) => ({ test, year }),
	loader: async ({ params, deps: { test, year } }) => {
		if (test) {
			return {
				schedule: {
					event: testLiveEvent,
					conference: testConferenceData,
					track: {
						id: "radio",
						name: "Radio",
					},
					type: {
						id: "devroom",
						name: "Developer Room",
					},
				},
				year,
				isTest: true,
				serverBookmark: null,
				serverNotes: [] as Note[],
			};
		}

		const schedule = await getAllData({ data: { year } });

		let serverBookmark = null;
		try {
			serverBookmark = import.meta.env.SSR
				? await getEventBookmark({
						data: { year, slug: params.slug },
					})
				: null;
		} catch (error) {
			console.warn("Failed to load bookmark:", error);
		}

		let serverNotes: Note[] = [];
		try {
			serverNotes = import.meta.env.SSR
				? await getNotes({ data: { year, eventId: params.slug } })
				: [];
		} catch (error) {
			console.warn("Failed to load notes:", error);
		}

		return {
			schedule: {
				event: schedule.events[params.slug],
				conference: schedule.conference,
				track: schedule.tracks[schedule.events[params.slug]?.trackKey],
				type: schedule.types[schedule.events[params.slug]?.type],
				persons: schedule.persons,
			},
			year,
			isTest: false,
			serverBookmark,
			serverNotes,
		};
	},
	head: ({ loaderData }) => ({
		meta: [
			...generateCommonSEOTags({
				title:
					loaderData?.schedule.event?.title ||
					`Event at ${conferenceConfig.name}`,
				description:
					loaderData?.schedule.event?.description ||
					loaderData?.schedule.event?.abstract ||
					`Event at ${conferenceConfig.name} ${loaderData?.year} in ${loaderData?.schedule.event?.room}`,
			}),
			{
				property: "og:type",
				content: "article",
			},
			{
				name: "twitter:card",
				content: "summary_large_image",
			},
		],
		scripts: loaderData?.schedule.event
			? [
					{
						type: "application/ld+json",
						children: getEventMetadataJson(
							loaderData.schedule.event,
							loaderData.schedule.conference,
							loaderData.year,
						),
					},
				]
			: [],
	}),
	staleTime: 1000 * 60 * 5, // 5 minutes
});

function EventPage() {
	const { schedule, year, isTest, serverBookmark, serverNotes } =
		Route.useLoaderData();
	const isClient = useIsClient();
	const headerSentinelRef = useRef<HTMLDivElement | null>(null);
	const [showStickyTitle, setShowStickyTitle] = useState(false);
	const [referenceTime, setReferenceTime] = useState<Date | undefined>(
		undefined,
	);
	const [testPresetId, setTestPresetId] =
		useState<EventPlayerTimePresetId>("live");
	const [testHasRoomStream, setTestHasRoomStream] = useState(true);
	const [testHasRecording, setTestHasRecording] = useState(false);

	const { bookmark, loading: bookmarkLoading } = useBookmark({
		year,
		slug: schedule?.event?.id,
	});
	const currentBookmark = isClient ? bookmark : serverBookmark;
	const eventFinished =
		schedule.event && schedule.conference && referenceTime
			? isEventFinished(schedule.event, schedule.conference, referenceTime)
			: false;
	const eventLive =
		schedule.event && schedule.conference && referenceTime
			? isEventLive(schedule.event, schedule.conference, referenceTime)
			: false;
	const canMarkAttendance = eventFinished || eventLive;
	const favouriteStatus = isClient
		? resolveFavouriteStatus({
				bookmark,
				bookmarkLoading,
			})
		: (serverBookmark?.status ?? "unfavourited");

	const testPreset =
		eventPlayerTimePresets.find((candidate) => candidate.id === testPresetId) ??
		eventPlayerTimePresets[2];
	const testEventStart =
		isTest && schedule.event && schedule.conference
			? getEventDateTime(schedule.event, schedule.conference)
			: null;
	const testReferenceTime = testEventStart
		? new Date(testEventStart.getTime() + testPreset.offsetMinutes * 60_000)
		: undefined;
	const playerEvent =
		isTest && schedule.event
			? {
					...schedule.event,
					streams: testHasRoomStream ? schedule.event.streams : [],
					links: (testHasRecording
						? [testRecordingLink, ...schedule.event.links]
						: schedule.event.links
					).filter(
						(link) => !link.type?.startsWith("video/") || testHasRecording,
					),
				}
			: schedule.event;
	useEffect(() => {
		if (!isClient) {
			return;
		}
		setReferenceTime(new Date());
		const el = headerSentinelRef.current;
		if (!el) {
			return;
		}

		const observer = new IntersectionObserver(
			([entry]) => {
				setShowStickyTitle(!entry.isIntersecting);
			},
			{ threshold: 0 },
		);

		observer.observe(el);
		return () => observer.disconnect();
	}, [isClient]);

	useEffect(() => {
		if (!isClient) {
			return;
		}
		const interval = setInterval(() => {
			setReferenceTime(new Date());
		}, 30_000);
		return () => clearInterval(interval);
	}, [isClient]);

	if (!schedule.event?.title || !schedule.conference) {
		return (
			<PageShell maxWidth="none">
				<PageHeader heading="Event not found" />
				<EmptyStateCard
					title="Whoops!"
					description="We couldn't find this event. It may have been removed or the link is incorrect."
				/>
			</PageShell>
		);
	}

	const actions = (
		<EventActions
			event={schedule.event}
			year={year}
			bookmark={currentBookmark}
			favouriteStatus={favouriteStatus}
			eventFinished={eventFinished}
			canMarkAttendance={canMarkAttendance}
		/>
	);

	return (
		<PageShell maxWidth="none">
			<PageHeader
				heading={
					<span className="[overflow-wrap:anywhere]">
						{schedule.event.title}
					</span>
				}
				year={year}
				breadcrumbs={[
					{ title: schedule.type?.name, href: `/type/${schedule.type?.id}` },
					{
						title: schedule.track?.name,
						href: schedule.track?.id
							? `/track/${encodeURIComponent(schedule.track.id)}`
							: "#",
					},
				]}
				subtitle={schedule.event.subtitle}
				metadata={getEventHeaderMetadata(schedule.event, year)}
				additionalHeadingPaddingClass="h-0 md:h-6"
			>
				<div className="hidden md:flex items-center md:pl-6 md:pr-3 gap-2">
					{actions}
				</div>
			</PageHeader>
			<div ref={headerSentinelRef} />
			<div className="sticky top-14 z-12 -mx-4 px-4 py-3 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b md:hidden">
				<div
					className={`flex items-center transition-all duration-300 ease-out ${showStickyTitle ? "gap-3" : "gap-0"}`}
				>
					<div
						className={`min-w-0 overflow-hidden transition-all duration-300 ease-out ${
							showStickyTitle ? "flex-1 opacity-100" : "w-0 flex-none opacity-0"
						}`}
					>
						<span className="block text-sm font-medium text-foreground truncate">
							{schedule.event.title}
						</span>
					</div>
					<div
						className={`flex items-center transition-all duration-300 ease-out ${
							showStickyTitle ? "gap-2 shrink-0" : "gap-2 flex-1 [&>*]:flex-1"
						}`}
					>
						{actions}
					</div>
				</div>
			</div>
			<div className="w-full mt-4 md:mt-0">
				{isTest && (
					<div className="mb-4">
						<EventPlayerTestControls
							presetId={testPresetId}
							onPresetChange={setTestPresetId}
							hasRoomStream={testHasRoomStream}
							onHasRoomStreamChange={setTestHasRoomStream}
							hasRecording={testHasRecording}
							onHasRecordingChange={setTestHasRecording}
						/>
					</div>
				)}
				<EventMain
					event={playerEvent}
					conference={schedule.conference}
					year={year}
					referenceTime={isTest ? testReferenceTime : referenceTime}
					persons={schedule.persons}
					serverNotes={serverNotes}
				/>
			</div>
		</PageShell>
	);
}
