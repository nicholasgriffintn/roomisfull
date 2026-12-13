import { conferenceConfig } from "@roomisfull/conference";
import { Link } from "@tanstack/react-router";
import { getResizedImageSrc } from "~/utils/image-resize";
import { useCampusViewport } from "./use-campus-viewport";
import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { campusBuildings, campusTiles } from "~/conferences/fosdem/campus";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";

type CampusMapProps = {
	year: number;
	building?: string;
	available: string[];
	compact?: boolean;
	highlighted?: string[];
};

export function CampusMap({
	year,
	building,
	available,
	compact,
	highlighted,
}: CampusMapProps) {
	const [tileFailed, setTileFailed] = useState(false);
	const selected = campusBuildings.find((item) => item.id === building);
	const { viewport, zoom, changeZoom } = useCampusViewport(selected);
	return (
		<div className="relative isolate overflow-hidden rounded-xl border bg-muted">
			<div
				ref={viewport}
				className={cn(
					"overflow-auto [scrollbar-width:none]",
					compact
						? "aspect-[3/2]"
						: selected
							? "aspect-[3/2] md:aspect-[608/704]"
							: "aspect-[608/704]",
				)}
			>
				<div
					className="relative aspect-[608/704]"
					style={{ width: `${zoom * 100}%` }}
				>
					<svg
						aria-hidden="true"
						viewBox="0 128 608 704"
						className="absolute inset-0 size-full"
					>
						{campusTiles.map((tile) => (
							<image
								key={tile.url}
								href={tile.url}
								onError={() => setTileFailed(true)}
								x={tile.x}
								y={tile.y}
								width="256"
								height="256"
							/>
						))}
					</svg>
					{campusBuildings
						.filter((item) => available.includes(item.id))
						.map(({ id, path, x, y }) => (
							<Link
								key={id}
								to="/rooms"
								search={{ year, building: id }}
								aria-label={`Building ${id}`}
								aria-current={id === building ? "location" : undefined}
								className={cn(
									"group no-underline pointer-events-none absolute inset-0 focus:outline-none hover:z-10 focus-visible:z-10",
									highlighted &&
										!highlighted.includes(id) &&
										"opacity-40 hover:opacity-100 focus-visible:opacity-100",
								)}
							>
								<svg
									aria-hidden="true"
									viewBox="0 128 608 704"
									className="absolute inset-0 size-full"
								>
									<path
										d={path}
										fillRule="evenodd"
										vectorEffect="non-scaling-stroke"
										strokeWidth="2"
										className={cn(
											"pointer-events-auto stroke-purple-900 fill-purple-700/20 group-hover:fill-purple-700/50 group-focus-visible:fill-purple-700/50",
											(id === building || highlighted?.includes(id)) &&
												"fill-purple-700/60 stroke-[3]",
										)}
									/>
								</svg>
								<span
									style={{
										left: `${(x / 608) * 100}%`,
										top: `${(y / 704) * 100}%`,
									}}
									className={cn(
										"absolute pointer-events-auto -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-purple-900 px-1.5 min-w-7 text-center text-sm font-bold shadow-md group-focus-visible:ring-4 group-focus-visible:ring-black group-hover:scale-110",
										id === building || highlighted?.includes(id)
											? "z-10 bg-purple-900 text-white ring-2 ring-white"
											: "bg-white text-purple-950",
									)}
								>
									{id}
								</span>
							</Link>
						))}
				</div>
			</div>
			{tileFailed && conferenceConfig.map && (
				<>
					<img
						src={conferenceConfig.map.image}
						alt={conferenceConfig.map.description}
						className="absolute inset-0 h-full w-full object-cover"
					/>
					<a
						href={getResizedImageSrc(conferenceConfig.map.image, 1200, 800)}
						className="absolute right-2 top-2 rounded bg-background p-2 text-sm"
					>
						Open static map
					</a>
				</>
			)}
			<div className="absolute z-20 left-2 top-2 flex flex-col gap-1">
				<Button
					variant="outline"
					size="icon"
					aria-label="Zoom in"
					disabled={zoom === 3}
					onClick={() => changeZoom(zoom + 1)}
				>
					<Plus />
				</Button>
				<Button
					variant="outline"
					size="icon"
					aria-label="Zoom out"
					disabled={zoom === 1}
					onClick={() => changeZoom(zoom - 1)}
				>
					<Minus />
				</Button>
			</div>
			<a
				className="absolute z-20 bottom-0 right-0 bg-white/95 px-1 text-xs text-black underline"
				href="https://www.openstreetmap.org/copyright"
			>
				© OpenStreetMap contributors
			</a>
		</div>
	);
}
