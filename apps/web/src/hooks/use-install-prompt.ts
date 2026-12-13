"use client";

import { useCallback, useEffect, useState } from "react";

const DISMISSED_KEY = "installPromptDismissed";

interface BeforeInstallPromptEvent extends Event {
	prompt: () => Promise<void>;
	userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isStandaloneDisplay(): boolean {
	if (typeof window === "undefined") {
		return false;
	}
	return (
		window.matchMedia("(display-mode: standalone)").matches ||
		(window.navigator as Navigator & { standalone?: boolean }).standalone ===
			true
	);
}

function isIOSDevice(): boolean {
	if (typeof navigator === "undefined") {
		return false;
	}
	return (
		/iPhone|iPad|iPod/i.test(navigator.userAgent) ||
		(navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
	);
}

export function useInstallPrompt() {
	const [deferredPrompt, setDeferredPrompt] =
		useState<BeforeInstallPromptEvent | null>(null);
	const [standalone, setStandalone] = useState(false);
	const [ios, setIos] = useState(false);
	const [dismissed, setDismissed] = useState(true);

	useEffect(() => {
		setStandalone(isStandaloneDisplay());
		setIos(isIOSDevice());
		try {
			setDismissed(localStorage.getItem(DISMISSED_KEY) === "1");
		} catch {
			setDismissed(false);
		}

		const onBeforeInstallPrompt = (event: Event) => {
			event.preventDefault();
			setDeferredPrompt(event as BeforeInstallPromptEvent);
		};
		const onAppInstalled = () => {
			setDeferredPrompt(null);
			setStandalone(true);
			try {
				localStorage.removeItem(DISMISSED_KEY);
			} catch {
				// Storage may be unavailable in private browsing.
			}
		};
		const onDisplayModeChange = () => setStandalone(isStandaloneDisplay());

		window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
		window.addEventListener("appinstalled", onAppInstalled);
		const media = window.matchMedia("(display-mode: standalone)");
		media.addEventListener?.("change", onDisplayModeChange);

		return () => {
			window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
			window.removeEventListener("appinstalled", onAppInstalled);
			media.removeEventListener?.("change", onDisplayModeChange);
		};
	}, []);

	const promptInstall = useCallback(async () => {
		if (!deferredPrompt) {
			return;
		}
		await deferredPrompt.prompt();
		const choice = await deferredPrompt.userChoice;
		setDeferredPrompt(null);
		if (choice.outcome === "accepted") {
			setStandalone(true);
		}
	}, [deferredPrompt]);

	const dismiss = useCallback(() => {
		setDismissed(true);
		try {
			localStorage.setItem(DISMISSED_KEY, "1");
		} catch {
			// Storage may be unavailable in private browsing.
		}
	}, []);

	const canPrompt = !standalone && !dismissed && Boolean(deferredPrompt);
	const showIosInstructions =
		!standalone && !dismissed && ios && !deferredPrompt;

	return {
		canPrompt,
		showIosInstructions,
		isStandalone: standalone,
		promptInstall,
		dismiss,
	};
}
