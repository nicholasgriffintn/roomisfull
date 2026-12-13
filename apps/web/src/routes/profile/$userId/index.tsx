import { brand, conferenceConfig } from "@roomisfull/conference";
import { createFileRoute, Navigate } from "@tanstack/react-router";

import { useUserId } from "~/hooks/use-user-id";
import { PageHeader } from "~/components/shared/PageHeader";
import { ConferenceBadge } from "~/components/Profile/ConferenceBadge";
import { constants } from "~/constants";
import { BookmarksList } from "~/components/Bookmarks/BookmarksList";
import { useUserBookmarks } from "~/hooks/use-user-bookmarks";
import { useConferenceData } from "~/hooks/use-conference-data";
import { buildHomeLink } from "~/lib/link-builder";
import { generateCommonSEOTags } from "~/utils/seo-generator";
import { PageShell } from "~/components/shared/PageShell";
import { RouteLoadingState } from "~/components/shared/RouteLoadingState";
import { NotFound } from "~/components/shared/NotFound";
import { getAllData } from "~/server/functions/schedule";
import { getUserBookmarks } from "~/server/functions/bookmarks";
import { getUserDetails } from "~/server/functions/user";
import { getPublicUserStats } from "~/server/functions/user-stats";
import { usePublicUserStats } from "~/hooks/use-user-stats";
import { YearInReview } from "~/components/Profile/Analytics/YearInReview";
import { useAuth } from "~/hooks/use-auth";
import { useIsClient } from "~/hooks/use-is-client";
import { pruneConferenceData } from "~/server/lib/schedule-prune";

export const Route = createFileRoute("/profile/$userId/")({
	component: ProfilePage,
	head: () => ({
		meta: [
			...generateCommonSEOTags({
				title: `Profile | ${brand.name}`,
				description: `View ${conferenceConfig.name} conference schedule and bookmarks.`,
			}),
		],
	}),
	validateSearch: ({
		year,
		day,
		view,
		tab,
	}: {
		year: number;
		day?: string;
		view?: string;
		tab?: "events" | "tracks" | "all";
	}) => {
		const normalizedYear =
			(constants.AVAILABLE_YEARS.includes(year) && year) ||
			constants.DEFAULT_YEAR;
		const normalizedTab =
			tab && ["events", "tracks", "all"].includes(tab) ? tab : undefined;

		return {
			year: normalizedYear,
			day: day || undefined,
			view: view || undefined,
			...(normalizedTab ? { tab: normalizedTab } : {}),
		};
	},
	loaderDeps: ({ search: { year, day, view, tab } }) => ({
		year,
		day,
		view,
		tab,
	}),
	loader: async ({ params, deps: { year } }) => {
		const userId = params.userId;

		try {
			const [scheduleData, user] = await Promise.all([
				getAllData({ data: { year } }),
				getUserDetails({ data: { userId } }),
			]);

			const [serverBookmarks, serverPublicStats] = await Promise.all([
				user?.bookmarks_visibility === "public"
					? getUserBookmarks({ data: { year, userId } })
					: [],
				getPublicUserStats({ data: { year, userId } }),
			]);

			return {
				year,
				scheduleData: pruneConferenceData(scheduleData, serverBookmarks),
				user,
				serverBookmarks,
				serverPublicStats,
				notFound: false,
			};
		} catch {
			const scheduleData = await getAllData({ data: { year } });
			return {
				year,
				scheduleData: pruneConferenceData(scheduleData, []),
				user: null,
				serverBookmarks: [],
				serverPublicStats: null,
				notFound: true,
			};
		}
	},
	staleTime: 1000 * 60 * 5, // 5 minutes
});

function ProfilePage() {
	const {
		year,
		scheduleData: serverConferenceSchedule,
		user: serverUser,
		serverBookmarks,
		serverPublicStats,
		notFound,
	} = Route.useLoaderData();
	const { tab: tabRaw, day, view } = Route.useSearch();
	const tab = tabRaw ?? "events";
	const resolvedDay = day;

	const routeUserId = Route.useParams().userId;

	const { user, loading, error } = useUserId({
		userId: routeUserId,
	});

	const shouldLoadBookmarks =
		Boolean(user) && user?.bookmarks_visibility === "public";
	const { bookmarks, loading: bookmarksLoading } = useUserBookmarks({
		year,
		userId: routeUserId,
		enabled: shouldLoadBookmarks,
	});

	const { scheduleData } = useConferenceData({
		year,
		initialData: serverConferenceSchedule,
		initialDataIsPartial: true,
	});
	const isClient = useIsClient();
	const hasServerSnapshot = Boolean(serverConferenceSchedule);
	const useServerSnapshot =
		!isClient || loading || bookmarksLoading || !scheduleData || !bookmarks;
	const resolvedUser = useServerSnapshot ? serverUser : user;
	const resolvedBookmarks = useServerSnapshot ? serverBookmarks : bookmarks;
	const resolvedBookmarksLoading = useServerSnapshot ? false : bookmarksLoading;
	const resolvedConferenceSchedule = useServerSnapshot
		? serverConferenceSchedule
		: scheduleData;

	const { user: sessionUser } = useAuth();
	const isOwner = Boolean(
		resolvedUser && sessionUser && sessionUser.id === resolvedUser.id,
	);
	const isYearInReviewVisible =
		Boolean(resolvedUser) &&
		(isOwner || resolvedUser?.year_in_review_visibility === "public");
	const { stats: publicStats } = usePublicUserStats({
		userId: routeUserId,
		year,
		enabled: Boolean(user) && isYearInReviewVisible,
		initialData: serverPublicStats ?? undefined,
	});
	const resolvedPublicStats =
		publicStats !== null ? publicStats : serverPublicStats;

	if (notFound) {
		return <NotFound />;
	}

	if (isClient && loading && !hasServerSnapshot) {
		return <RouteLoadingState message="Loading profile..." />;
	}

	if (error) {
		return <NotFound />;
	}

	if (!resolvedUser) {
		return <Navigate {...buildHomeLink()} />;
	}

	return (
		<PageShell>
			<PageHeader heading="Profile" displayHeading={false} year={year} />
			<div className="space-y-8">
				<div className="flex flex-col lg:flex-row items-start gap-8">
					<div className="w-full lg:w-auto lg:max-w-md">
						<ConferenceBadge
							user={resolvedUser}
							conferenceYear={year}
							stats={isYearInReviewVisible ? resolvedPublicStats : undefined}
							isPublicPage
						/>
					</div>

					{resolvedUser.bookmarks_visibility === "public" ? (
						<div className="w-full lg:flex-1 space-y-8">
							<div className="space-y-4">
								<h2 className="text-2xl font-bold text-foreground">
									Shared Bookmarks
								</h2>
								<BookmarksList
									bookmarks={resolvedBookmarks}
									scheduleData={resolvedConferenceSchedule}
									year={year}
									loading={resolvedBookmarksLoading}
									day={resolvedDay}
									view={view}
									tab={tab}
									showConflicts={true}
									defaultViewMode="schedule"
									showViewMode={false}
									isProfilePage={true}
								/>
							</div>
						</div>
					) : (
						<div className="flex-1 space-y-8">
							<div className="space-y-4">
								<h2 className="text-2xl font-bold text-foreground">
									Shared Bookmarks
								</h2>
								<p className="text-sm text-muted-foreground">
									This user has not shared their bookmarks with you.
								</p>
							</div>
						</div>
					)}
				</div>

				{isYearInReviewVisible && (
					<section className="space-y-4">
						<h2 className="text-2xl font-bold text-foreground">
							Year in Review
						</h2>
						<YearInReview
							stats={resolvedPublicStats}
							user={resolvedUser}
							year={year}
							isPublic
						/>
					</section>
				)}
			</div>
		</PageShell>
	);
}
