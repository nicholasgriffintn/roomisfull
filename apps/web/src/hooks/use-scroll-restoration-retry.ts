"use client";

import { useEffect, useRef } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";

import {
	getScrollRetryTarget,
	recordScrollPosition,
	type ScrollPositionMap,
} from "~/lib/scroll-restoration";

const SCROLL_RETRY_WINDOW_MS = 3000;

type ScrollLocationLike = {
	href: string;
	state?: unknown;
};

function getLocationScrollKey(location: ScrollLocationLike): string {
	const state = location.state as { __TSR_key?: string } | undefined;
	return state?.__TSR_key || location.href;
}

export function useScrollRestorationRetry() {
	const router = useRouter();
	const positionsRef = useRef<ScrollPositionMap>(new Map());
	const locationKey = useRouterState({
		select: (state) => getLocationScrollKey(state.location),
	});
	const initialLocationKeyRef = useRef(locationKey);
	const hash = useRouterState({ select: (state) => state.location.hash });

	useEffect(() => {
		const positions = positionsRef.current;
		recordScrollPosition(
			positions,
			initialLocationKeyRef.current,
			window.scrollY,
		);

		const unsubscribe = router.subscribe("onBeforeLoad", (event) => {
			if (event.fromLocation) {
				recordScrollPosition(
					positions,
					getLocationScrollKey(event.fromLocation),
					window.scrollY,
				);
			}
		});

		return unsubscribe;
	}, [router]);

	useEffect(() => {
		const target = getScrollRetryTarget({
			positions: positionsRef.current,
			key: locationKey,
			hash,
			currentScrollY: window.scrollY,
		});
		if (target === null) {
			return;
		}

		let cancelled = false;
		const cancel = () => {
			cancelled = true;
		};
		const cancelEvents: Array<keyof WindowEventMap> = [
			"wheel",
			"touchstart",
			"keydown",
		];
		for (const eventName of cancelEvents) {
			window.addEventListener(eventName, cancel, { passive: true });
		}

		const deadline = performance.now() + SCROLL_RETRY_WINDOW_MS;
		let frameId = 0;
		const retry = () => {
			if (cancelled || performance.now() > deadline) {
				return;
			}
			if (window.scrollY >= target - 1) {
				return;
			}
			window.scrollTo({ top: target, behavior: "auto" });
			frameId = requestAnimationFrame(retry);
		};
		frameId = requestAnimationFrame(retry);

		return () => {
			cancelled = true;
			cancelAnimationFrame(frameId);
			for (const eventName of cancelEvents) {
				window.removeEventListener(eventName, cancel);
			}
		};
	}, [locationKey, hash]);
}
