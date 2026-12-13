import { getSpeakerProfileUrl } from "~/lib/link-builder";
import { CalendarLinks } from "~/components/shared/CalendarLinks";
import { Icons } from "~/components/shared/Icons";
import { PageHeaderNavigation } from "~/components/shared/PageHeader";
import { ScheduleImage } from "~/components/shared/ScheduleImage";
import { ScheduleText } from "~/components/shared/ScheduleText";
import { Button } from "~/components/ui/button";
import type { Person } from "~/types/conference";

type SpeakerProfileProps = {
	person: Person;
	year: number;
};

function SpeakerActions({ person }: { person: Person }) {
	const profileUrl = getSpeakerProfileUrl(person);

	return (
		<div className="col-span-full flex flex-wrap gap-2 empty:hidden max-[350px]:[&>*]:px-2">
			{profileUrl && (
				<Button asChild variant="secondary">
					<a
						href={profileUrl}
						target="_blank"
						rel="noopener noreferrer"
						className="no-underline"
					>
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
			<header className="mb-6 grid has-[>img]:grid-cols-[auto_minmax(0,1fr)] items-center gap-4 border-b pb-6 sm:flex sm:items-start sm:gap-6">
				<ScheduleImage
					url={person.avatarUrl}
					size={160}
					className="size-20 object-cover object-top sm:size-32 lg:size-40"
				/>
				<div className="contents sm:flex sm:min-w-0 sm:flex-1 sm:flex-col sm:gap-4">
					<div className="contents sm:flex sm:flex-col sm:items-start sm:gap-4 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-4">
						<h1 className="font-heading text-3xl [overflow-wrap:anywhere] sm:text-4xl lg:text-5xl">
							{person.name}
						</h1>
						<SpeakerActions person={person} />
					</div>
					{biography && (
						<section
							aria-label="Biography"
							className="col-span-full max-w-prose text-base leading-6 [overflow-wrap:anywhere]"
						>
							<ScheduleText
								text={biography}
								markdown={person.textFormat === "markdown"}
							/>
						</section>
					)}
				</div>
			</header>
		</>
	);
}
