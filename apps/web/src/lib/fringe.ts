import { isWebUrl } from "@roomisfull/conference/utils/guards";

export function getRegistrationDetails(registration?: string) {
	const value = registration?.trim();

	if (!value) {
		return null;
	}

	if (/^(none|no)$/i.test(value)) {
		return { text: "No registration required" };
	}

	if (/^(yes|required)$/i.test(value)) {
		return { text: "Registration required" };
	}

	const url = value.match(/https?:\/\/\S+$/)?.[0];

	if (isWebUrl(url)) {
		const note = value.slice(0, -url.length).replace(/[\s-]+$/, "");
		return { text: note ? `Registration · ${note}` : "", url };
	}

	if (/registration/i.test(value)) {
		return { text: value.charAt(0).toUpperCase() + value.slice(1) };
	}

	return { text: `Registration · ${value}` };
}
