import { Link } from "@tanstack/react-router";

import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { FeaturedConferenceImage } from "~/components/shared/FeaturedConferenceImage";
import { constants } from "~/constants";
import type { TypeIds, Track } from "~/types/conference";
import {
	typeDescriptions,
	imageDetailsByType,
} from "~/conferences/presentation";

type TypesListProps = {
	types: {
		[key: string]: {
			id: TypeIds;
			name: string;
			trackCount: number;
		};
	};
	tracks?: Record<string, Track>;
};

export function TypesList({ types, tracks }: TypesListProps) {
	const typeKeys = Object.keys(types);

	const getSingleTrackForType = (typeId: string): Track | undefined => {
		if (!tracks || typeId === "lightningtalk") {
			return undefined;
		}

		const tracksForType = Object.values(tracks).filter(
			(track) => track.type === typeId,
		);
		return tracksForType.length === 1 ? tracksForType[0] : undefined;
	};

	return (
		<ul className="flex flex-wrap gap-y-3 md:gap-y-4 -mx-4 md:-mx-1 lg:-mx-4">
			{typeKeys.map((typeKey: string, index: number) => {
				const isLikelyLcpImage = index === 0;
				return (
					<li
						key={types[typeKey].id}
						className="w-full px-0 md:w-1/2 lg:w-1/3 md:px-1 lg:px-4"
					>
						<Card className="lg:max-w-md w-full rounded-none border-x-0 border-b-0 shadow-none md:rounded-lg md:border md:shadow-sm">
							<CardHeader>
								<CardTitle>
									{(() => {
										const singleTrack = getSingleTrackForType(
											types[typeKey].id,
										);
										return singleTrack ? (
											<Link
												search={(prev: any) => ({
													...prev,
													year: prev.year || constants.DEFAULT_YEAR,
													day: prev.day || undefined,
												})}
												to="/track/$slug"
												params={{ slug: singleTrack.id }}
												className="no-underline"
											>
												{types[typeKey].name}
											</Link>
										) : (
											<Link
												search={(prev: any) => ({
													...prev,
													year: prev.year || constants.DEFAULT_YEAR,
													day: prev.day || undefined,
												})}
												to="/type/$slug"
												params={{ slug: types[typeKey].id }}
												className="no-underline"
											>
												{types[typeKey].name}
											</Link>
										);
									})()}
								</CardTitle>
								<CardDescription>
									<div className="flex flex-row">
										<span className="text-xs">
											{types[typeKey].trackCount} TRACKS
										</span>
									</div>
								</CardDescription>
							</CardHeader>
							<CardContent className="w-full">
								{imageDetailsByType[types[typeKey].id] && (
									<div className="min-h-[151px] bg-muted rounded-md mb-4">
										<FeaturedConferenceImage
											type={types[typeKey].id}
											size="featured"
											className="w-full rounded-md"
											loading={isLikelyLcpImage ? "eager" : "lazy"}
											fetchPriority={isLikelyLcpImage ? "high" : "auto"}
											decoding="async"
											showCaptionOnHover
										/>
									</div>
								)}
								{typeDescriptions[typeKey] && (
									<p className="text-sm">{typeDescriptions[typeKey]}</p>
								)}
							</CardContent>
							<CardFooter>
								{(() => {
									const singleTrack = getSingleTrackForType(types[typeKey].id);
									return (
										<Button
											variant="secondary"
											asChild
											className="w-full no-underline"
										>
											<Link
												search={(prev: any) => ({
													...prev,
													year: prev.year || constants.DEFAULT_YEAR,
													day: prev.day || undefined,
												})}
												to={singleTrack ? "/track/$slug" : "/type/$slug"}
												params={{
													slug: singleTrack
														? singleTrack.id
														: types[typeKey].id,
												}}
											>
												View {types[typeKey].name ?? "Tracks"}
											</Link>
										</Button>
									);
								})()}
							</CardFooter>
						</Card>
					</li>
				);
			})}
		</ul>
	);
}
