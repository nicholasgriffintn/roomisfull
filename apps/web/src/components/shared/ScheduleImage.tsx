import { useState } from "react";
import { isWebUrl } from "@roomisfull/conference/utils/guards";

export function ScheduleImage({ url, size }: { url?: string; size: number }) {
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
			className="shrink-0 rounded-lg object-contain"
			style={{ width: size, height: size }}
			onError={() => setFailed(url)}
		/>
	);
}
