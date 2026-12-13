import { createFileRoute } from "@tanstack/react-router";
import { conferenceConfig } from "@roomisfull/conference";

import { FringeEvents } from "~/components/Schedule/FringeEvents";
import { PageHeader } from "~/components/shared/PageHeader";
import { PageShell } from "~/components/shared/PageShell";
import { typeDescriptions } from "~/conferences/presentation";
import { constants } from "~/constants";
import { getAllData } from "~/server/functions/schedule";
import { generateCommonSEOTags } from "~/utils/seo-generator";

export const Route = createFileRoute("/fringe")({
	component: FringePage,
	validateSearch: ({ year }: { year: number }) => ({
		year: constants.AVAILABLE_YEARS.includes(year)
			? year
			: constants.DEFAULT_YEAR,
	}),
	loaderDeps: ({ search: { year } }) => ({ year }),
	loader: async ({ deps: { year } }) => {
		const { conference } = await getAllData({ data: { year } });

		return { year, events: conference.fringe ?? [] };
	},
	head: ({ loaderData }) => ({
		meta: generateCommonSEOTags({
			title: `Fringe events | ${conferenceConfig.name} ${loaderData?.year}`,
			description: typeDescriptions.fringe,
		}),
	}),
});

function FringePage() {
	const { events, year } = Route.useLoaderData();

	return (
		<PageShell>
			<PageHeader
				heading="Fringe events"
				year={year}
				breadcrumbs={[{ title: "Schedule", href: "/", search: { year } }]}
				text={typeDescriptions.fringe}
			/>
			<FringeEvents events={events} />
		</PageShell>
	);
}
