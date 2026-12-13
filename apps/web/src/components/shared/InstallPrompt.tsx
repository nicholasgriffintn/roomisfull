"use client";

import { brand } from "@roomisfull/conference";

import { useInstallPrompt } from "~/hooks/use-install-prompt";
import { Button } from "~/components/ui/button";
import { Icons } from "~/components/shared/Icons";

export function InstallPrompt() {
	const { canPrompt, showIosInstructions, promptInstall, dismiss } =
		useInstallPrompt();

	if (!canPrompt && !showIosInstructions) {
		return null;
	}

	return (
		<section
			className="fixed inset-x-4 bottom-[4.75rem] z-50 mx-auto w-auto max-w-md rounded-lg border bg-background p-4 shadow-lg sm:inset-x-auto sm:right-4 sm:mx-0"
			aria-label={`Install ${brand.name}`}
		>
			<div className="flex items-start gap-3">
				<Icons.download className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
				<div className="min-w-0 flex-1">
					<p className="font-medium">Install {brand.name}</p>
					<p className="mt-1 text-sm text-muted-foreground">
						{showIosInstructions
							? "Tap the Share button, then “Add to Home Screen” to install the app for offline access and notifications."
							: "Add the app to your home screen for offline access to your schedule, bookmarks, and notes."}
					</p>
					<div className="mt-3 flex gap-2">
						{canPrompt && (
							<Button size="sm" onClick={() => void promptInstall()}>
								Install app
							</Button>
						)}
						<Button size="sm" variant="outline" onClick={dismiss}>
							Not now
						</Button>
					</div>
				</div>
				<Button
					size="icon"
					variant="ghost"
					className="h-8 w-8 shrink-0"
					onClick={dismiss}
					aria-label="Dismiss install prompt"
				>
					<Icons.close className="h-4 w-4" />
				</Button>
			</div>
		</section>
	);
}
