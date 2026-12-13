import { getRouteApi, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { EmptyStateCard } from "~/components/shared/EmptyStateCard";
import { Icons } from "~/components/shared/Icons";
import { ScheduleImage } from "~/components/shared/ScheduleImage";
import { Button } from "~/components/ui/button";
import {
	type DirectorySpeaker,
	getSpeakerPage,
	indexSpeakers,
} from "~/lib/speaker-directory";
import { SpeakerFilters } from "./SpeakerFilters";

const route = getRouteApi("/speakers/");

function SpeakerPagination({
	current,
	pages,
}: {
	current: number;
	pages: number;
}) {
	const search = route.useSearch();
	return (
		<nav
			aria-label="Speaker pages"
			className="flex items-center justify-center gap-3 sm:gap-6"
		>
			<Button
				variant="outline"
				size="sm"
				asChild={current > 1}
				disabled={current === 1}
			>
				{current > 1 ? (
					<Link
						className="no-underline!"
						to="/speakers"
						search={{ ...search, page: current - 1 }}
					>
						Previous
					</Link>
				) : (
					"Previous"
				)}
			</Button>
			<span className="text-sm tabular-nums">
				Page {current} of {pages}
			</span>
			<Button
				variant="outline"
				size="sm"
				asChild={current < pages}
				disabled={current === pages}
			>
				{current < pages ? (
					<Link
						className="no-underline!"
						to="/speakers"
						search={{ ...search, page: current + 1 }}
					>
						Next
					</Link>
				) : (
					"Next"
				)}
			</Button>
		</nav>
	);
}

export function SpeakerList({
	persons,
	year,
}: {
	persons: DirectorySpeaker[];
	year: number;
}) {
	const search = route.useSearch();
	const index = useMemo(() => indexSpeakers(persons), [persons]);
	const available = useMemo(
		() => new Set(index.map(({ initial }) => initial)),
		[index],
	);
	const { speakers, current, pages, total, offset } = getSpeakerPage(
		index,
		search,
	);

	if (!persons.length) {
		return (
			<EmptyStateCard
				title="No speakers listed"
				description={`No speakers are available for ${year}.`}
			/>
		);
	}

	return (
		<div className="space-y-5">
			<SpeakerFilters available={available} />
			<div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
				<p
					aria-live="polite"
					aria-atomic="true"
					className="text-sm text-muted-foreground tabular-nums"
				>
					{total > 0 && `${offset + 1}–${offset + speakers.length} of `}
					{total} {total === 1 ? "speaker" : "speakers"}
				</p>
				{pages > 1 && <SpeakerPagination current={current} pages={pages} />}
			</div>
			{total ? (
				<ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
					{speakers.map((person) => (
						<li key={person.id}>
							<Link
								to="/speakers/$slug"
								params={{ slug: person.slug || person.id }}
								search={{ year, day: undefined, sortFavourites: undefined }}
								className="group flex h-full min-h-16 items-center gap-3 rounded-xl border bg-card/60 p-3 text-foreground no-underline transition-colors hover:border-primary/50 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
							>
								<span
									aria-hidden
									className="relative grid size-10 shrink-0 place-items-center overflow-hidden bg-secondary font-heading text-secondary-foreground"
								>
									{Array.from(person.name.trim())[0]?.toUpperCase()}
									<ScheduleImage
										url={person.avatarUrl}
										size={80}
										className="absolute inset-0 size-full bg-secondary object-cover object-top"
									/>
								</span>
								<span className="flex-1 font-medium [overflow-wrap:anywhere]">
									{person.name}
								</span>
								<Icons.arrowLeft
									aria-hidden
									className="size-4 shrink-0 rotate-180 text-muted-foreground group-hover:text-primary"
								/>
							</Link>
						</li>
					))}
				</ul>
			) : (
				<EmptyStateCard
					title="No speakers found"
					description="Try another name or starting letter."
					actions={
						<Button asChild variant="outline">
							<Link className="no-underline!" to="/speakers" search={{ year }}>
								Show all speakers
							</Link>
						</Button>
					}
				/>
			)}
			{pages > 1 && <SpeakerPagination current={current} pages={pages} />}
		</div>
	);
}
