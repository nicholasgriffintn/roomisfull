import { brand } from "@roomisfull/conference";
import { createFileRoute, Link } from "@tanstack/react-router";

import { PageHeader } from "~/components/shared/PageHeader";
import { EventList } from "~/components/Event/EventList";
import { getAllData } from "~/server/functions/schedule";
import { testLiveEvents, testConferenceData } from "~/data/test-data";
import { constants } from "~/constants";
import { isEventLive, isEventUpcoming } from "~/lib/dateTime";
import { sortEvents, sortUpcomingEvents } from "~/lib/sorting";
import { useAuth } from "~/hooks/use-auth";
import { useBookmarks } from "~/hooks/use-bookmarks";
import { useMutateBookmark } from "~/hooks/use-mutate-bookmark";
import { getBookmarkSnapshot } from "~/lib/bookmark-snapshot";
import { isEvent } from "~/lib/type-guards";
import { generateCommonSEOTags } from "~/utils/seo-generator";
import { PageShell } from "~/components/shared/PageShell";
import { SectionStack } from "~/components/shared/SectionStack";
import { cn } from "~/lib/utils";

export const Route = createFileRoute("/live/")({
	component: LivePage,
	validateSearch: ({
		test,
		year,
		bookmarkedOnly,
	}: {
		test: boolean;
		year: string;
		bookmarkedOnly?: boolean | string;
	}) => ({
		test: test === true,
		bookmarkedOnly: bookmarkedOnly === true || bookmarkedOnly === "true",
		year:
			(constants.AVAILABLE_YEARS.includes(Number(year)) && Number(year)) ||
			constants.DEFAULT_YEAR,
	}),
	loaderDeps: ({ search: { test, year } }) => ({ test, year }),
	loader: async ({ deps: { test, year } }) => {
		if (test) {
			const testNow = new Date(testConferenceData.start);
			const liveEvents = testLiveEvents.filter((event) =>
				isEventLive(event, testConferenceData, testNow),
			);
			const upcomingEvents = testLiveEvents.filter((event) =>
				isEventUpcoming(event, testConferenceData, 30, testNow),
			);

			return { liveEvents, upcomingEvents, year, serverBookmarks: [] };
		}
		const [data, serverBookmarks] = await Promise.all([
			getAllData({ data: { year } }),
			getBookmarkSnapshot(year),
		]);

		const liveEvents = Object.values(data.events)
			.filter((event) => isEvent(event) && isEventLive(event, data.conference))
			.sort(sortEvents);

		const upcomingEvents = Object.values(data.events)
			.filter(
				(event) => isEvent(event) && isEventUpcoming(event, data.conference),
			)
			.sort(sortUpcomingEvents);

		return { liveEvents, upcomingEvents, year, serverBookmarks };
	},
	head: () => ({
		meta: [
			...generateCommonSEOTags({
				title: `Live | ${brand.name}`,
				description: "All events that are currently live or starting soon",
			}),
		],
	}),
	staleTime: 1000 * 60 * 5, // 5 minutes
});

function LivePage() {
	const { liveEvents, upcomingEvents, year, serverBookmarks } =
		Route.useLoaderData();
	const { bookmarkedOnly } = Route.useSearch();

	const { user } = useAuth();
	const { bookmarks, loading: bookmarksLoading } = useBookmarks({
		year,
		initialServerBookmarks: serverBookmarks,
	});
	const { create: createBookmark } = useMutateBookmark({ year });
	const onCreateBookmark = async (bookmark: any) => {
		await createBookmark(bookmark);
	};

	const bookmarkedSlugs = new Set(
		bookmarks
			.filter((bookmark) => bookmark.status === "favourited")
			.map((bookmark) => bookmark.slug),
	);
	const isBookmarksFilterReady = !bookmarkedOnly || !bookmarksLoading;
	const visibleLiveEvents =
		bookmarkedOnly && isBookmarksFilterReady
			? liveEvents.filter((event) => bookmarkedSlugs.has(event.id))
			: liveEvents;
	const visibleUpcomingEvents =
		bookmarkedOnly && isBookmarksFilterReady
			? upcomingEvents.filter((event) => bookmarkedSlugs.has(event.id))
			: upcomingEvents;

	return (
		<PageShell>
			<PageHeader
				heading="Live & Upcoming"
				text="All events that are currently live or starting soon"
				year={year}
			/>
			<div className="mb-6 inline-flex items-center gap-1 rounded-xl border border-white/20 bg-background/95 p-1 shadow-lg shadow-black/5 dark:border-white/10 dark:shadow-black/20">
				<Link
					to="."
					resetScroll={false}
					search={(prev) => ({ ...prev, bookmarkedOnly: false })}
					className={cn(
						"inline-flex h-9 items-center justify-center whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-all no-underline",
						!bookmarkedOnly
							? "bg-secondary text-foreground shadow-lg shadow-black/5 dark:shadow-black/20 border border-white/20 dark:border-white/10"
							: "text-muted-foreground hover:text-foreground hover:bg-white/50 dark:hover:bg-white/5",
					)}
				>
					All Events
				</Link>
				<Link
					to="."
					resetScroll={false}
					search={(prev) => ({ ...prev, bookmarkedOnly: true })}
					className={cn(
						"inline-flex h-9 items-center justify-center whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-all no-underline",
						bookmarkedOnly
							? "bg-secondary text-foreground shadow-lg shadow-black/5 dark:shadow-black/20 border border-white/20 dark:border-white/10"
							: "text-muted-foreground hover:text-foreground hover:bg-white/50 dark:hover:bg-white/5",
					)}
				>
					My Bookmarks
				</Link>
			</div>
			<SectionStack>
				<section>
					<EventList
						events={visibleLiveEvents}
						year={year}
						defaultViewMode="calendar"
						title="Live Now"
						user={user}
						onCreateBookmark={onCreateBookmark}
						emptyStateTitle={
							bookmarkedOnly
								? "No bookmarked live events"
								: "No live events found"
						}
						emptyStateMessage={
							bookmarkedOnly
								? "None of your bookmarks are live right now"
								: "Come back later to see live events"
						}
						serverBookmarks={serverBookmarks}
					/>
				</section>

				<section>
					<EventList
						events={visibleUpcomingEvents}
						year={year}
						defaultViewMode="calendar"
						title="Starting Soon"
						user={user}
						onCreateBookmark={onCreateBookmark}
						emptyStateTitle={
							bookmarkedOnly
								? "No bookmarked upcoming events"
								: "No upcoming events found"
						}
						emptyStateMessage={
							bookmarkedOnly
								? "None of your bookmarks are starting soon"
								: "Come back later to see upcoming events"
						}
						serverBookmarks={serverBookmarks}
					/>
				</section>
			</SectionStack>
		</PageShell>
	);
}
