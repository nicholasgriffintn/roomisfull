import { isWebUrl } from "@roomisfull/conference/utils/guards";
import { Button } from "~/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "~/components/ui/tooltip";
import { Icons } from "./Icons";

export function CalendarLinks({
	url,
	subscribe = false,
}: {
	url?: string;
	subscribe?: boolean;
}) {
	if (!isWebUrl(url)) {
		return null;
	}

	if (!subscribe) {
		return (
			<Tooltip>
				<TooltipTrigger asChild>
					<Button asChild variant="outline">
						<a
							href={url}
							target="_blank"
							rel="noopener noreferrer"
							aria-label="Add to calendar"
						>
							<Icons.calendar aria-hidden />
						</a>
					</Button>
				</TooltipTrigger>
				<TooltipContent>Add to calendar</TooltipContent>
			</Tooltip>
		);
	}

	const subscriptionUrl = url.replace(/^https?:/i, "webcal:");

	return (
		<>
			<div className="no-js-only">
				<a
					href={url}
					target="_blank"
					rel="noopener noreferrer"
					className="underline"
				>
					Download calendar
				</a>
				<a href={subscriptionUrl} className="ml-3 underline">
					Subscribe
				</a>
			</div>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button variant="outline" className="js-only">
						<Icons.calendar aria-hidden />
						Calendar
						<Icons.chevronDown aria-hidden />
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className="w-56">
					<DropdownMenuItem asChild>
						<a
							href={url}
							target="_blank"
							rel="noopener noreferrer"
							className="min-h-10 no-underline"
						>
							<Icons.download aria-hidden />
							Download .ics file
						</a>
					</DropdownMenuItem>
					<DropdownMenuItem asChild>
						<a href={subscriptionUrl} className="min-h-10 no-underline">
							<Icons.calendar aria-hidden />
							Subscribe
						</a>
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		</>
	);
}
