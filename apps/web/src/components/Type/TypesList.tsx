import { Link } from "@tanstack/react-router";
import { FeaturedConferenceImage } from "~/components/shared/FeaturedConferenceImage";
import { Button } from "~/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "~/components/ui/card";
import {
	imageDetailsByType,
	typeDescriptions,
} from "~/conferences/presentation";
import { constants } from "~/constants";
import type { Track, TypeData } from "~/types/conference";

type TypesListProps = {
	types: Record<string, Pick<TypeData, "id" | "name" | "trackCount">>;
	tracks?: Record<string, Track>;
	year?: number;
	fringeCount?: number;
};

type CategoryCardProps = {
	id: string;
	name: string;
	count: string;
	year: number;
	track?: Track;
	priority?: boolean;
};

function CategoryCard({
	id,
	name,
	count,
	year,
	track,
	priority,
}: CategoryCardProps) {
	const to = track ? "/track/$slug" : "/type/$slug";
	const target = id === "fringe" ? "/fringe" : to;
	const params = { slug: track?.id ?? id };
	const search = {
		year,
		day: undefined,
		view: undefined,
		sortFavourites: undefined,
	};

	return (
		<li className="w-full px-0 md:w-1/2 lg:w-1/3 md:px-1 lg:px-4">
			<Card className="flex h-full flex-col lg:max-w-md w-full rounded-none border-x-0 border-b-0 shadow-none md:rounded-lg md:border md:shadow-sm">
				<CardHeader>
					<CardTitle>
						<Link
							to={target}
							params={params}
							search={search}
							className="no-underline"
						>
							{name}
						</Link>
					</CardTitle>
					<CardDescription className="text-xs">{count}</CardDescription>
				</CardHeader>
				<CardContent className="w-full">
					{imageDetailsByType[id] && (
						<div className="min-h-[151px] bg-muted rounded-md mb-4">
							<FeaturedConferenceImage
								type={id}
								size="featured"
								className="w-full rounded-md"
								loading={priority ? "eager" : "lazy"}
								fetchPriority={priority ? "high" : "auto"}
								decoding="async"
								showCaptionOnHover
							/>
						</div>
					)}
					{typeDescriptions[id] && (
						<p className="text-sm">{typeDescriptions[id]}</p>
					)}
				</CardContent>
				<CardFooter className="mt-auto">
					<Button variant="secondary" asChild className="w-full no-underline">
						<Link to={target} params={params} search={search}>
							View {name}
						</Link>
					</Button>
				</CardFooter>
			</Card>
		</li>
	);
}

export function TypesList({
	types,
	tracks = {},
	year = constants.DEFAULT_YEAR,
	fringeCount = 0,
}: TypesListProps) {
	const allTracks = Object.values(tracks);
	const scheduledTypes = Object.values(types).filter(
		(type) => type.trackCount > 0,
	);

	return (
		<ul className="flex flex-wrap gap-y-3 md:gap-y-4 -mx-4 md:-mx-1 lg:-mx-4">
			{scheduledTypes.map(({ id, name, trackCount }, index) => {
				const matches = allTracks.filter((track) => track.type === id);
				const singleTrack = id !== "lightningtalk" && matches.length === 1;

				return (
					<CategoryCard
						key={id}
						id={id}
						name={name}
						count={`${trackCount} ${trackCount === 1 ? "TRACK" : "TRACKS"}`}
						year={year}
						track={singleTrack ? matches[0] : undefined}
						priority={index === 0}
					/>
				);
			})}
			{fringeCount > 0 && (
				<CategoryCard
					id="fringe"
					name="Fringe events"
					count={`${fringeCount} ${fringeCount === 1 ? "EVENT" : "EVENTS"}`}
					year={year}
				/>
			)}
		</ul>
	);
}
