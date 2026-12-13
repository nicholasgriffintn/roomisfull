import { conferenceConfig } from "@roomisfull/conference";
import { createFileRoute } from "@tanstack/react-router";

import { constants } from "~/constants";
import { SpeakerProfile } from "~/components/Speaker/SpeakerProfile";
import { SpeakerSessions } from "~/components/Speaker/SpeakerSessions";
import { getAllData } from "~/server/functions/schedule";
import type { Conference, Event } from "~/types/conference";
import { PageHeader } from "~/components/shared/PageHeader";
import { EmptyStateCard } from "~/components/shared/EmptyStateCard";
import { useAuth } from "~/hooks/use-auth";
import { useMutateBookmark } from "~/hooks/use-mutate-bookmark";
import { getBookmarks } from "~/server/functions/bookmarks";
import { isEvent } from "~/lib/type-guards";
import { generateCommonSEOTags } from "~/utils/seo-generator";
import { PageShell } from "~/components/shared/PageShell";
import type { BookmarkAction } from "~/components/shared/types";

export const Route = createFileRoute("/speakers/$slug")({
	component: SpeakerPage,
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
	loader: async ({ params, deps: { year } }) => {
		const data = (await getAllData({ data: { year } })) as Conference;

		const person = Object.values(data.persons || {}).find(
			(p) => p.slug === params.slug || p.id === params.slug,
		);

		let personEvents: Event[] = [];
		if (person) {
			personEvents = Object.values(data.events).filter(
				(event) => isEvent(event) && event.personIds?.includes(person.id),
			);
		}

		const serverBookmarks = await getBookmarks({
			data: { year, status: "favourited" },
		});

		return {
			schedule: {
				person,
				personEvents,
				conference: data.conference,
				days: Object.values(data.days),
			},
			year,
			serverBookmarks,
		};
	},
	head: ({ loaderData }) => ({
		meta: [
			...generateCommonSEOTags({
				title: `${loaderData?.schedule.person?.name} | Speakers | ${conferenceConfig.name} ${loaderData?.year}`,
				description: `Speaker profile for ${loaderData?.schedule.person?.name} at ${conferenceConfig.name} ${loaderData?.year}. ${loaderData?.schedule.person?.biography ? `${loaderData.schedule.person.biography.substring(0, 160)}...` : "View sessions and biography."}`,
			}),
		],
	}),
	staleTime: 1000 * 60 * 5, // 5 minutes
});

function SpeakerPage() {
	const { schedule, year, serverBookmarks } = Route.useLoaderData();
	const { day, sortFavourites } = Route.useSearch();
	const navigate = Route.useNavigate();
	const { person, personEvents, days } = schedule;
	const { user } = useAuth();
	const { create: createBookmark } = useMutateBookmark({ year });
	const onCreateBookmark = async (bookmark: BookmarkAction) => {
		await createBookmark({ ...bookmark, year });
	};
	const handleSortFavouritesChange = (checked: boolean) => {
		navigate({
			search: (prev) => ({
				...prev,
				sortFavourites: checked ? "true" : undefined,
			}),
		});
	};

	if (!person) {
		return (
			<PageShell maxWidth="none">
				<PageHeader heading="Speaker not found" />
				<EmptyStateCard
					title="Whoops!"
					description="We couldn't find this speaker profile."
				/>
			</PageShell>
		);
	}

	return (
		<PageShell>
			<SpeakerProfile person={person} year={year} />
			<SpeakerSessions
				events={personEvents}
				year={year}
				days={days}
				day={day}
				sortFavourites={sortFavourites}
				onSortFavouritesChange={handleSortFavouritesChange}
				user={user}
				onCreateBookmark={onCreateBookmark}
				serverBookmarks={serverBookmarks}
			/>
		</PageShell>
	);
}
