import { cn } from "~/lib/utils";
import { useState } from "react";
import { isWebUrl } from "@roomisfull/conference/utils/guards";

type ScheduleImageProps = {
	url?: string;
	size: number;
	className?: string;
};

export function ScheduleImage({ url, size, className }: ScheduleImageProps) {
	const [failed, setFailed] = useState<string>();

	if (!isWebUrl(url) || failed === url || new URL(url).protocol !== "https:") {
		return null;
	}

	return (
		<img
			src={url}
			alt=""
			loading="lazy"
			referrerPolicy="no-referrer"
			width={size}
			height={size}
			className={cn("aspect-square shrink-0 object-contain", className)}
			onError={() => setFailed(url)}
		/>
	);
}
