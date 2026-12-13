"use client";

import { EventSidebar } from "~/components/Event/EventSidebar";
import { EventPlayer } from "~/components/Event/EventPlayer";
import { ChatAlert } from "~/components/Event/ChatAlert";
import {
	ResizableHandle,
	ResizablePanel,
	ResizablePanelGroup,
} from "~/components/ui/resizable";
import { useWindowSize } from "~/hooks/use-window-size";
import type { Event, ConferenceData, Person } from "~/types/conference";
import { imageDetailsByType } from "~/conferences/presentation";
import { specialRooms } from "~/conferences/presentation";
import { EventContent } from "~/components/Event/EventContent";
import type { Note } from "~/server/db/schema";

type EventMainProps = {
	event: Event;
	conference: ConferenceData;
	year: number;
	referenceTime?: Date;
	persons?: Record<string, Person>;
	serverNotes?: Note[];
};

const eventLayoutPanelIds = ["event-player-panel", "event-notes-panel"];

export function EventMain({
	event,
	conference,
	year,
	referenceTime,
	persons,
	serverNotes,
}: EventMainProps) {
	const roomType = event.room?.[0];
	const specialRoom = roomType && specialRooms[roomType];
	const imageDetails = imageDetailsByType[event.type];

	const { width } = useWindowSize();
	const isMobile = width > 0 ? width < 768 : false;

	if (specialRoom) {
		return (
			<div className="space-y-4">
				<div className="prose prose-lg prose-indigo text-foreground">
					{specialRoom.description(year)}
				</div>
				{event.chat && (
					<div className="border rounded-md overflow-hidden">
						<ChatAlert chatUrl={event.chat} />
					</div>
				)}
				<EventContent year={year} event={event} persons={persons} />
			</div>
		);
	}

	const player = (
		<div className="h-full flex flex-col">
			<div className="flex-1">
				<EventPlayer
					event={event}
					conference={conference}
					referenceTime={referenceTime}
					year={year}
				/>
			</div>
			{event.chat && (
				<div id="chat" className="scroll-mt-32">
					<ChatAlert chatUrl={event.chat} />
				</div>
			)}
		</div>
	);
	const sidebar = (
		<EventSidebar
			event={event}
			year={year}
			isMobile={isMobile}
			serverNotes={serverNotes}
		/>
	);

	return (
		<>
			{isMobile ? (
				<div className="rounded-lg">
					{player}
					<div className="mt-4">{sidebar}</div>
				</div>
			) : (
				<ResizablePanelGroup
					autoSaveId="event-layout-desktop"
					panelIds={eventLayoutPanelIds}
					orientation="horizontal"
					className="min-h-[200px] rounded-lg border"
				>
					<ResizablePanel
						id="event-player-panel"
						minSize="50%"
						defaultSize="75%"
					>
						{player}
					</ResizablePanel>
					<ResizableHandle withHandle />
					<ResizablePanel
						id="event-notes-panel"
						minSize="20%"
						defaultSize="25%"
					>
						{sidebar}
					</ResizablePanel>
				</ResizablePanelGroup>
			)}
			<div className="w-full">
				<EventContent year={year} event={event} persons={persons} />
				{imageDetails && (
					<div className="mt-4">
						{(event.abstract || event.links?.length > 0) && (
							<hr className="my-4" />
						)}
						<span className="text-sm block mb-2">
							Notice: The placeholder video image{" "}
							{imageDetails.author && <>by {imageDetails.author} </>}is licensed
							under{" "}
							{imageDetails.licenseUrl ? (
								<a
									href={imageDetails.licenseUrl}
									target="_blank"
									rel="noreferrer"
								>
									{imageDetails.license}
								</a>
							) : (
								imageDetails.license
							)}
							.{" "}
							{imageDetails?.original ? (
								<a
									href={imageDetails.original}
									target="_blank"
									rel="noreferrer"
								>
									The original image can be found here
								</a>
							) : (
								<span>The original image link is unavailable.</span>
							)}
						</span>
						{imageDetails?.changes && (
							<span className="text-xs block mt-1">
								Changes made to the image are: {imageDetails.changes}
							</span>
						)}
					</div>
				)}
			</div>
		</>
	);
}
