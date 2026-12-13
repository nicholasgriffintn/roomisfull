import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useSession } from "~/hooks/use-session";
import { useOnlineStatus } from "~/hooks/use-online-status";
import {
	checkAndSyncOnOnline,
	registerBackgroundSync,
} from "~/lib/backgroundSync";
import { enableSync, getSyncQueue } from "~/lib/localStorage";

export function useOfflineSync() {
	const { data: user, isError, isFetching } = useSession();
	const online = useOnlineStatus();
	const client = useQueryClient();
	const [status, setStatus] = useState<
		"idle" | "syncing" | "success" | "error"
	>("idle");
	const [pendingCount, setPendingCount] = useState(0);
	const userId = user?.id;
	useEffect(() => {
		if (!userId || !online || isError || isFetching) {
			setStatus("idle");
			return;
		}
		enableSync();
		navigator.storage?.persist?.().catch(() => undefined);
		let disposed = false;
		let running = false;
		let requested = false;
		let timer: number | undefined;
		let delay = 5000;
		async function sync() {
			if (disposed || !navigator.onLine) {
				return;
			}
			if (running) {
				requested = true;
				return;
			}
			running = true;
			window.clearTimeout(timer);
			try {
				const queued = await getSyncQueue();
				setPendingCount(queued.length);
				if (disposed) {
					return;
				}
				if (queued.length) {
					setStatus("syncing");
				}
				const results = await checkAndSyncOnOnline(userId);
				if (disposed) {
					return;
				}
				if (results?.bookmarks.syncedCount) {
					await client.invalidateQueries({ queryKey: ["bookmarks"] });
					await client.invalidateQueries({ queryKey: ["local-bookmarks"] });
				}
				if (disposed) {
					return;
				}
				const remaining = await getSyncQueue();
				setPendingCount(remaining.length);
				if (disposed) {
					return;
				}
				if (remaining.length) {
					throw new Error("Changes pending");
				}
				delay = 5000;
				setStatus(queued.length ? "success" : "idle");
				timer = window.setTimeout(() => setStatus("idle"), 3000);
			} catch {
				if (disposed) {
					return;
				}
				setStatus("error");
				timer = window.setTimeout(sync, delay);
				delay = Math.min(delay * 2, 120000);
			} finally {
				running = false;
				if (requested && !disposed) {
					requested = false;
					void sync();
				}
			}
		}
		function onMessage(event: MessageEvent) {
			if (event.data?.type === "TRIGGER_BACKGROUND_SYNC") {
				void sync();
			}
			if (event.data?.type === "PUSH_SUBSCRIPTION_CHANGED") {
				const subscription = event.data.subscription;
				const endpoint = subscription?.endpoint;
				const auth = subscription?.keys?.auth;
				const p256dh = subscription?.keys?.p256dh;
				if (endpoint && auth && p256dh) {
					void import("~/server/functions/subscriptions")
						.then(({ createSubscription }) =>
							createSubscription({ data: { endpoint, auth, p256dh } }),
						)
						.catch(() => undefined);
				}
			}
		}
		function onChange() {
			registerBackgroundSync();
			void sync();
		}
		window.addEventListener("bookmark-change", onChange);
		window.addEventListener("focus", sync);
		navigator.serviceWorker?.addEventListener("message", onMessage);
		void getSyncQueue().then((queued) => {
			if (!disposed) {
				setPendingCount(queued.length);
			}
		});
		void sync();
		return () => {
			disposed = true;
			window.clearTimeout(timer);
			window.removeEventListener("bookmark-change", onChange);
			window.removeEventListener("focus", sync);
			navigator.serviceWorker?.removeEventListener("message", onMessage);
		};
	}, [client, userId, online, isError, isFetching]);
	return { status, pendingCount };
}
