import { conferenceConfig } from "@roomisfull/conference";
import * as Sentry from "@sentry/react";
import type { AnyRouter } from "@tanstack/react-router";

let isInitialised = false;

export function initSentry(router: AnyRouter) {
	if (isInitialised || typeof window === "undefined") {
		return;
	}

	Sentry.init({
		dsn: conferenceConfig.integrations.sentryWebDsn,
		environment: import.meta.env.MODE,
		integrations: [Sentry.tanstackRouterBrowserTracingIntegration(router)],
		sampleRate: 1,
		tracesSampleRate: 0,
		beforeSend(event) {
			if (event.request?.url) {
				try {
					const url = new URL(event.request.url);
					url.searchParams.delete("q");
					event.request.url = url.toString();
				} catch {
					event.request.url = undefined;
				}
			}
			return event.exception?.values?.length ? event : null;
		},
		beforeSendTransaction() {
			return null;
		},
		enabled: import.meta.env.PROD,
	});

	isInitialised = true;
}
