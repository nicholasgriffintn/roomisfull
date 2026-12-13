import { useRef, useState, useEffect } from "react";
export function useCampusViewport(selected?: { x: number; y: number }) {
	const viewport = useRef<HTMLDivElement>(null);
	const [zoom, setZoom] = useState(1);
	useEffect(() => {
		const container = viewport.current;
		if (!container || !selected) {
			return;
		}
		const centre = () => {
			container.scrollTop =
				(container.scrollHeight * selected.y) / 704 -
				container.clientHeight / 2;
		};
		centre();
		const observer = new ResizeObserver(centre);
		observer.observe(container);
		return () => observer.disconnect();
	}, [selected]);
	function changeZoom(next: number) {
		const container = viewport.current;
		if (!container) {
			return;
		}
		const { clientWidth, clientHeight, scrollLeft, scrollTop } = container;
		const x =
			zoom === 1 && selected
				? selected.x / 608
				: (scrollLeft + clientWidth / 2) / (clientWidth * zoom);
		const y =
			zoom === 1 && selected
				? selected.y / 704
				: (scrollTop + clientHeight / 2) / container.scrollHeight;
		setZoom(next);
		requestAnimationFrame(() => {
			container.scrollLeft = clientWidth * (x * next - 0.5);
			container.scrollTop = container.scrollHeight * y - clientHeight / 2;
		});
	}

	return { viewport, zoom, changeZoom };
}
