import { brand, conferenceConfig } from "@roomisfull/conference";
import {
	createFileRoute,
	type SearchSchemaInput,
} from "@tanstack/react-router";
import { SpeakerList } from "~/components/Speaker/SpeakerList";
import { PageHeader } from "~/components/shared/PageHeader";
import { PageShell } from "~/components/shared/PageShell";
import {
	type SpeakerSearch,
	validateSpeakerSearch,
} from "~/lib/speaker-directory";
import { getAllData } from "~/server/functions/schedule";
import { generateCommonSEOTags } from "~/utils/seo-generator";

export const Route = createFileRoute("/speakers/")({
	component: SpeakersPage,
	validateSearch: (search: SpeakerSearch & SearchSchemaInput) =>
		validateSpeakerSearch(search),
	loaderDeps: ({ search: { year } }) => ({ year }),
	loader: async ({ deps: { year } }) => {
		const data = await getAllData({ data: { year } });
		const persons = Object.values(data.persons ?? {}).map(
			({ id, slug, name, avatarUrl }) => ({ id, slug, name, avatarUrl }),
		);
		return { persons, year };
	},
	head: () => ({
		meta: [
			...generateCommonSEOTags({
				title: `Speakers | ${brand.name}`,
				description: `All speakers at ${conferenceConfig.name}`,
			}),
		],
	}),
	staleTime: 1000 * 60 * 5, // 5 minutes
});

function SpeakersPage() {
	const { persons, year } = Route.useLoaderData();

	return (
		<PageShell>
			<PageHeader
				heading="Speakers"
				subtitle={`${conferenceConfig.name} ${year}`}
				year={year}
			/>
			<SpeakerList persons={persons} year={year} />
		</PageShell>
	);
}
