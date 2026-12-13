export type ScrollPositionMap = Map<string, number>;

export function recordScrollPosition(
	positions: ScrollPositionMap,
	key: string,
	scrollY: number,
): void {
	if (!key || !Number.isFinite(scrollY)) {
		return;
	}
	positions.set(key, scrollY);
}

/**
 * Returns the scroll Y to retry towards for a location, or null when no
 * retry is needed. TanStack Router restores scroll exactly once when a
 * route first renders; if the page is still short (loading spinner, lazy
 * lists) the browser clamps the position and it is lost. Retrying while
 * the page grows lets the restore land once the height is available.
 */
export function getScrollRetryTarget({
	positions,
	key,
	hash,
	currentScrollY,
}: {
	positions: ScrollPositionMap;
	key: string;
	hash?: string;
	currentScrollY: number;
}): number | null {
	if (!key || hash) {
		return null;
	}

	const target = positions.get(key);
	if (target === undefined || target <= 0) {
		return null;
	}

	if (currentScrollY >= target - 1) {
		return null;
	}

	return target;
}
