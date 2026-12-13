"use client";

import { brand, conferenceConfig } from "@roomisfull/conference";

import { useEffect } from "react";

import { toast } from "~/hooks/use-toast";
import { Button } from "~/components/ui/button";

export function ServiceWorkerUpdater() {
	useEffect(() => {
		const handleAppInstalled = () => {
			toast({
				title: "Successfully Installed",
				description: `${brand.name} has been added to your home screen`,
				duration: 3000,
			});
			localStorage.removeItem("installPromptDismissed");
		};

		window.addEventListener("appinstalled", handleAppInstalled);

		const handleSwUpdate = () => {
			toast({
				title: "Update Available",
				description: "A new version is available. Click to update.",
				duration: 0,
				action: (
					<Button
						variant="outline"
						onClick={() => {
							navigator.serviceWorker.controller?.postMessage({
								type: "SKIP_WAITING",
							});
							window.location.reload();
						}}
					>
						Update
					</Button>
				),
			});
		};

		const supportsBroadcastChannel =
			typeof window !== "undefined" && "BroadcastChannel" in window;

		const dataChannel = supportsBroadcastChannel
			? new BroadcastChannel(`roomisfull-${conferenceConfig.id}-data-updates`)
			: null;

		if (dataChannel) {
			dataChannel.onmessage = () => {
				toast({
					title: "New Data Available",
					description: "Refresh to see the latest content.",
					duration: 5000,
				});
			};
		}

		window.addEventListener("swUpdated", handleSwUpdate);

		return () => {
			window.removeEventListener("swUpdated", handleSwUpdate);
			window.removeEventListener("appinstalled", handleAppInstalled);
			dataChannel?.close();
		};
	}, []);

	return null;
}
