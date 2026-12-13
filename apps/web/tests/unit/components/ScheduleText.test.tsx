import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ScheduleText } from "~/components/shared/ScheduleText";

it("renders schedule links and lists without executing HTML or accepting unsafe URLs", () => {
	const text = [
		"**Project** [website](https://example.org)",
		"- [unsafe](javascript:alert)",
		"- <img src=x onerror=alert(1)>",
	].join("\n");

	const { container } = render(<ScheduleText text={text} markdown />);

	expect(screen.getAllByRole("link")).toHaveLength(1);
	expect(screen.getByRole("link").getAttribute("href")).toBe(
		"https://example.org",
	);
	expect(screen.getAllByRole("listitem")).toHaveLength(2);
	expect(container.querySelector("img")).toBeNull();
	expect(screen.getByText("unsafe")).toBeTruthy();
});
