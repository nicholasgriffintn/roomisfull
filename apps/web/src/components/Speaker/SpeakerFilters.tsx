import { getRouteApi, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Icons } from "~/components/shared/Icons";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { initials } from "~/lib/speaker-directory";

const route = getRouteApi("/speakers/");

export function SpeakerFilters({ available }: { available: Set<string> }) {
	const { year, q, letter } = route.useSearch();
	const navigate = route.useNavigate();
	const input = useRef<HTMLInputElement>(null);
	const [value, setValue] = useState(q);
	useEffect(() => setValue(q), [q]);

	function search(query: string) {
		setValue(query);
		void navigate({
			search: { year, q: query || undefined },
			replace: true,
			resetScroll: false,
		});
	}

	return (
		<div className="space-y-4">
			<search>
				<form
					method="get"
					action="/speakers"
					onSubmit={(event) => {
						event.preventDefault();
						search(value);
					}}
					className="relative max-w-lg"
				>
					<input type="hidden" name="year" value={year} />
					<Icons.search
						aria-hidden
						className="absolute left-3 top-3 size-4 text-muted-foreground"
					/>
					<Input
						ref={input}
						name="q"
						aria-label="Search speakers"
						placeholder="Search speakers by name"
						className="px-10"
						value={value}
						onChange={(event) => search(event.target.value)}
					/>
					{value && (
						<Button
							type="button"
							variant="ghost"
							size="icon"
							aria-label="Clear search"
							className="absolute right-0 top-0"
							onClick={() => {
								search("");
								input.current?.focus();
							}}
						>
							<Icons.close aria-hidden />
						</Button>
					)}
				</form>
			</search>
			<nav
				aria-label="Browse by first letter"
				className="grid grid-cols-7 gap-1 sm:grid-cols-[repeat(14,minmax(0,1fr))] xl:grid-cols-[repeat(28,minmax(0,1fr))]"
			>
				{["All", ...initials].map((label) => {
					const initial = label === "All" ? undefined : label;
					const selected = !q && initial === letter;
					if (initial && !available.has(initial) && !selected) {
						return (
							<span
								key={label}
								className="grid h-10 place-items-center text-sm text-muted-foreground/50"
							>
								{label}
							</span>
						);
					}
					return (
						<Button
							key={label}
							asChild
							variant={selected ? "default" : "ghost"}
							className="px-0 no-underline!"
						>
							<Link
								to="/speakers"
								search={{ year, letter: initial }}
								resetScroll={false}
								activeOptions={{ exact: true }}
								aria-current={selected ? "true" : undefined}
								aria-label={label === "#" ? "Other initials" : undefined}
							>
								{label}
							</Link>
						</Button>
					);
				})}
			</nav>
		</div>
	);
}
