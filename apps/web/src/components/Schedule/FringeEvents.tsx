import type { FringeEvent } from "@roomisfull/conference/types";
import { isWebUrl } from "@roomisfull/conference/utils/guards";
import { Icons } from "~/components/shared/Icons";
import { ItemListContainer } from "~/components/shared/ItemListContainer";
import { ListContainer } from "~/components/shared/ListContainer";
import { ScheduleListItem } from "~/components/shared/ScheduleListItem";
import { ShareButton } from "~/components/shared/ShareButton";
import { Button } from "~/components/ui/button";
import { getRegistrationDetails } from "~/lib/fringe";
import { formatDateRange } from "~/lib/dateTime";

function FringeActions({ event }: { event: FringeEvent }) {
	return (
		<div className="flex items-center gap-2 pt-1 lg:pt-0 lg:pl-6">
			<ShareButton title={event.name} text={event.name} url={event.url} />
			<Button variant="secondary" asChild className="w-full no-underline">
				<a href={event.url} target="_blank" rel="noopener noreferrer">
					View Event <Icons.externalLink aria-hidden />
				</a>
			</Button>
		</div>
	);
}

function FringeEventRow({ event }: { event: FringeEvent }) {
	const { name, url, starts, ends, location, cost, registration } = event;
	const details = getRegistrationDetails(registration);
	const hasLink = isWebUrl(url);
	const title = hasLink ? (
		<a
			href={url}
			target="_blank"
			rel="noopener noreferrer"
			className="no-underline hover:underline"
		>
			{name}
		</a>
	) : (
		name
	);

	return (
		<ScheduleListItem
			title={title}
			actions={hasLink && <FringeActions event={event} />}
		>
			<span className="flex items-center gap-1 text-xs">
				<Icons.calendar className="size-3.5" aria-hidden />
				{formatDateRange(starts, ends)}
			</span>
			<span className="flex items-center gap-1 text-xs">
				<Icons.mapPin className="size-3.5 shrink-0" aria-hidden />
				{location}
			</span>
			{cost && (
				<span className="text-xs">
					{/^(0|free|none)$/i.test(cost) ? "Free" : cost}
				</span>
			)}
			{details && (
				<p className="basis-full text-sm text-muted-foreground">
					{details.text}
					{details.url && (
						<a
							href={details.url}
							target="_blank"
							rel="noopener noreferrer"
							className="ml-2 text-foreground"
						>
							Register
						</a>
					)}
				</p>
			)}
		</ScheduleListItem>
	);
}

export function FringeEvents({ events }: { events: FringeEvent[] }) {
	return (
		<ItemListContainer
			items={events}
			emptyStateTitle="No fringe events"
			emptyStateMessage="No fringe events are listed for this year."
			renderList={(items) => (
				<ListContainer>
					{items.map((event) => (
						<li key={event.url + event.starts}>
							<FringeEventRow event={event} />
						</li>
					))}
				</ListContainer>
			)}
		/>
	);
}
