import type { ReactNode } from "react";

type ScheduleListItemProps = {
	title: ReactNode;
	actions: ReactNode;
	children: ReactNode;
};

export function ScheduleListItem({
	title,
	actions,
	children,
}: ScheduleListItemProps) {
	return (
		<div className="relative py-4 px-3 sm:px-4 hover:bg-muted/40 transition-colors">
			<div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
				<div className="flex flex-1 flex-col gap-2 min-w-0">
					<div className="font-semibold leading-tight text-base">{title}</div>
					<div className="flex flex-wrap gap-2">{children}</div>
				</div>
				{actions}
			</div>
		</div>
	);
}
