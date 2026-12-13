import { isWebUrl } from "@roomisfull/conference/utils/guards";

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

	return (
		<span className="inline-flex flex-wrap gap-3 text-sm">
			<a href={url} className="underline" rel="noreferrer">
				Add to calendar
			</a>
			{subscribe && (
				<a href={url.replace(/^https?:/i, "webcal:")} className="underline">
					Subscribe
				</a>
			)}
		</span>
	);
}
