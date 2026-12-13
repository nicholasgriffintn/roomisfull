import { isWebUrl } from "@roomisfull/conference/utils/guards";
import { CalendarLinks } from "~/components/shared/CalendarLinks";
import { Icons } from "~/components/shared/Icons";
import { PageHeaderNavigation } from "~/components/shared/PageHeader";
import { ScheduleImage } from "~/components/shared/ScheduleImage";
import { ScheduleText } from "~/components/shared/ScheduleText";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";
import type { Person } from "~/types/conference";

type SpeakerProfileProps = {
	person: Person;
	year: number;
};

function SpeakerActions({ person }: { person: Person }) {
	return (
		<div className="mt-4 flex flex-wrap gap-2 empty:hidden">
			{isWebUrl(person.url) && (
				<Button asChild variant="secondary">
					<a href={person.url} rel="noreferrer">
						Speaker profile
						<Icons.externalLink aria-hidden />
					</a>
				</Button>
			)}
			<CalendarLinks url={person.calendarUrl} subscribe />
		</div>
	);
}

export function SpeakerProfile({ person, year }: SpeakerProfileProps) {
	const biography = person.extended_biography || person.biography;

	return (
		<>
			<PageHeaderNavigation
				year={year}
				breadcrumbs={[{ title: "Speakers", href: "/speakers" }]}
			/>
			<div
				className={cn(
					"mb-8 grid gap-6 border-b pb-8",
					biography && "lg:grid-cols-[minmax(20rem,1fr)_2fr] lg:gap-12",
				)}
			>
				<header className="min-w-0">
					<div
						className={cn(
							"flex items-center gap-4",
							biography && "lg:flex-col lg:items-start",
						)}
					>
						<ScheduleImage
							url={person.avatarUrl}
							size={160}
							className="size-24 object-cover object-top lg:size-40"
						/>
						<h1 className="font-heading text-3xl [overflow-wrap:anywhere] sm:text-4xl">
							{person.name}
						</h1>
					</div>
					<SpeakerActions person={person} />
				</header>
				{biography && (
					<section className="min-w-0 max-w-prose space-y-3">
						<h2 className="text-xl font-semibold">Biography</h2>
						<div className="prose dark:prose-invert leading-7 text-foreground [overflow-wrap:anywhere] [&_p]:my-0">
							<ScheduleText
								text={biography}
								markdown={person.textFormat === "markdown"}
							/>
						</div>
					</section>
				)}
			</div>
		</>
	);
}
