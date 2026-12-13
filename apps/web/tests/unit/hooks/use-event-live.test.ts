import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useEventLive } from "~/hooks/use-event-live";

it("updates a cached live badge at the start and end of a session", () => {
	vi.useFakeTimers();
	vi.setSystemTime(new Date("2027-01-30T08:59:59Z"));

	try {
		const { result, unmount } = renderHook(() =>
			useEventLive({
				startsAt: "2027-01-30T10:00:00+01:00",
				duration: "00:10",
				isLive: true,
			}),
		);

		expect(result.current).toBe(false);
		act(() => {
			vi.advanceTimersByTime(1000);
		});
		expect(result.current).toBe(true);
		act(() => {
			vi.advanceTimersByTime(600000);
		});
		expect(result.current).toBe(false);
		unmount();
	} finally {
		vi.useRealTimers();
	}
});
