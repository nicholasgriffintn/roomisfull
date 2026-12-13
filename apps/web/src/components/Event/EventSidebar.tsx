import clsx from "clsx";

import type { Event } from "~/types/conference";
import type { Note } from "~/server/db/schema";
import { useAuth } from "~/hooks/use-auth";
import { useIsClient } from "~/hooks/use-is-client";
import { EventNotes } from "~/components/Event/EventNotes";
import { EventNotesMobile } from "~/components/Event/EventNotesMobile";
import { useLoadingState } from "~/hooks/use-loading-state";
import { LoadingState as LoadingStateComponent } from "~/components/shared/LoadingState";

type EventSidebarProps = {
	event: Event;
	isMobile?: boolean;
	year: number;
	serverNotes?: Note[];
};

export function EventSidebar({
	event,
	isMobile = false,
	year,
	serverNotes,
}: EventSidebarProps) {
	const { loading } = useAuth();
	const isClient = useIsClient();
	const showLoading = useLoadingState(loading);

	const sidebarClassName = clsx("h-full flex flex-col min-h-0", {
		"p-6": !isMobile,
		"pt-6 pb-6": isMobile,
	});

	return (
		<div className={sidebarClassName}>
			<h2 className="text-xl font-medium mb-4 text-foreground">Notes</h2>
			<div className="flex-1 flex flex-col min-h-0">
				{showLoading ? (
					<LoadingStateComponent
						type="skeleton"
						variant="full"
						className={clsx({
							"min-h-[40px] max-h-[40px]": isMobile,
						})}
					/>
				) : (
					<div className="flex-1 flex flex-col min-h-0">
						{isMobile && isClient ? (
							<EventNotesMobile
								event={event}
								year={year}
								serverNotes={serverNotes}
							/>
						) : (
							<EventNotes
								event={event}
								year={year}
								serverNotes={serverNotes}
								isMobile={isMobile}
							/>
						)}
					</div>
				)}
			</div>
		</div>
	);
}
