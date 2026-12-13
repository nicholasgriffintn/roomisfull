import type { ConferenceDetails } from "@roomisfull/conference/types";
import { CalendarLinks } from "./CalendarLinks";

export function ScheduleExtras({
	conference,
}: {
	conference: ConferenceDetails;
}) {
	const { calendarUrl, fringe, unscheduledTracks } = conference;

	if (!calendarUrl && !fringe?.length && !unscheduledTracks?.length) {
		return null;
	}

	return (
		<section className="space-y-4">
			<h2 className="text-xl font-semibold">More from the programme</h2>
			<CalendarLinks url={calendarUrl} subscribe />
			{Boolean(unscheduledTracks?.length) && (
				<details className="rounded-lg border p-4">
					<summary className="cursor-pointer font-medium">
						Awaiting a timetable ({unscheduledTracks?.length})
					</summary>
					<ul className="mt-4 grid gap-3 sm:grid-cols-2">
						{unscheduledTracks?.map((track) => (
							<li key={track.id}>
								<a className="underline" href={track.url} rel="noreferrer">
									{track.name}
								</a>
							</li>
						))}
					</ul>
				</details>
			)}
			{Boolean(fringe?.length) && (
				<details className="rounded-lg border p-4">
					<summary className="cursor-pointer font-medium">
						Fringe events ({fringe?.length})
					</summary>
					<ul className="mt-3 divide-y">
						{fringe?.map((event) => (
							<li
								key={event.url + event.starts}
								className="space-y-1 py-3 text-sm"
							>
								<a
									className="text-base font-medium underline"
									href={event.url}
									rel="noreferrer"
								>
									{event.name}
								</a>
								<p>
									{event.starts}
									{event.ends !== event.starts && ` – ${event.ends}`} ·{" "}
									{event.location}
								</p>
								{event.cost && (
									<p>{event.cost === "0" ? "Free" : event.cost}</p>
								)}
								{event.registration && (
									<p className="break-words text-muted-foreground">
										Registration · {event.registration}
									</p>
								)}
							</li>
						))}
					</ul>
				</details>
			)}
		</section>
	);
}
