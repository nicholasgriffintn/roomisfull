"use client";

import { AlertCircle, CheckCircle, Cloud, Wifi, WifiOff } from "lucide-react";
import { useOfflineSync } from "~/hooks/use-offline-sync";
import { LoadingState } from "~/components/shared/LoadingState";
import { useIsClient } from "~/hooks/use-is-client";
import { useOnlineStatus } from "~/hooks/use-online-status";
import { cn } from "~/lib/utils";

export function OfflineIndicator() {
	const isClient = useIsClient();
	const isOnline = useOnlineStatus();
	const { status: syncStatus, pendingCount } = useOfflineSync();
	const isVisible = !isOnline || syncStatus !== "idle" || pendingCount > 0;

	const getSyncIcon = () => {
		switch (syncStatus) {
			case "syncing":
				return <LoadingState type="spinner" size="sm" variant="inline" />;
			case "success":
				return <CheckCircle className="h-3 w-3 text-green-600" />;
			case "error":
				return <AlertCircle className="h-3 w-3 text-red-600" />;
			default:
				return <Cloud className="h-3 w-3" />;
		}
	};

	const getSyncText = () => {
		if (!isOnline && pendingCount > 0) {
			return `${pendingCount} change${pendingCount === 1 ? "" : "s"} waiting to sync`;
		}
		switch (syncStatus) {
			case "syncing":
				return "Syncing...";
			case "success":
				return "Synced";
			case "error":
				return "Saved locally. Retrying sync…";
			default:
				return "Offline";
		}
	};

	if (!isClient || !isVisible) {
		return null;
	}

	return (
		<div
			className={cn(
				"fixed bottom-4 right-4 z-50 animate-in slide-in-from-top-2 duration-300",
				"bg-background border rounded-lg shadow-lg p-3 flex items-center gap-3",
			)}
			role="status"
			aria-live="polite"
		>
			<div className="flex items-center gap-2">
				{isOnline ? (
					<Wifi className="h-4 w-4 text-green-600" />
				) : (
					<WifiOff className="h-4 w-4 text-orange-600" />
				)}
				<span className="text-sm font-medium">
					{isOnline ? "Back Online" : "Offline Mode"}
				</span>
			</div>

			{(isOnline && syncStatus !== "idle") || pendingCount > 0 ? (
				<div className="flex items-center gap-1">
					{getSyncIcon()}
					<span className="text-xs text-muted-foreground">{getSyncText()}</span>
				</div>
			) : null}
		</div>
	);
}
