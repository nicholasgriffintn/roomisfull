import type { QueryClient } from "@tanstack/react-query";
import {
	createRootRouteWithContext,
	Outlet,
	ScriptOnce,
	HeadContent,
	Scripts,
} from "@tanstack/react-router";
import { QueryClientProvider } from "@tanstack/react-query";

import appCss from "~/styles/app.css?url";
import { cn } from "~/lib/utils";
import { Header } from "~/components/Header";
import { Footer } from "~/components/Footer";
import { Toaster } from "~/components/ui/toaster";
import { OfflineIndicator } from "~/components/shared/OfflineIndicator";
import { ServiceWorkerUpdater } from "~/components/shared/ServiceWorkerUpdater";
import { InstallPrompt } from "~/components/shared/InstallPrompt";
import { AuthSnapshotProvider } from "~/contexts/AuthSnapshotContext";
// import { AppNotice } from "~/components/AppNotice";
import { siteMeta } from "~/constants/site";
import { PlayerProvider } from "~/contexts/PlayerContext";
import { TooltipProvider } from "~/components/ui/tooltip";
import { FloatingPlayer } from "~/components/FloatingPlayer";
import { VideoPortal } from "~/components/VideoPlayer/VideoPortal";
import { VideoProgressTracker } from "~/components/VideoPlayer/VideoProgressTracker";
import { getSession } from "~/server/functions/session";
import { useScrollRestorationRetry } from "~/hooks/use-scroll-restoration-retry";
import { generateCommonSEOTags } from "~/utils/seo-generator";
import { BottomTabNav } from "~/components/BottomTabNav";
import { navItems } from "~/components/shared/NavItems";
import { BookmarkConflictNotice } from "~/components/shared/BookmarkConflictNotice";
import { CanonicalMetadata } from "~/components/shared/CanonicalMetadata";
import { DevelopmentTools } from "~/components/shared/DevelopmentTools";
import { ThemeScript } from "~/components/shared/ThemeScript";
import { brand, conferenceConfig } from "@roomisfull/conference";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
	{
		head: () => ({
			meta: [
				{
					charSet: "utf-8",
				},
				{
					name: "viewport",
					content: "width=device-width, initial-scale=1, viewport-fit=cover",
				},
				...generateCommonSEOTags({
					title: siteMeta.title,
					description: siteMeta.description,
				}),
				{
					name: "theme-color",
					media: "(prefers-color-scheme: light)",
					content: "#f6faf8",
				},
				{
					name: "theme-color",
					media: "(prefers-color-scheme: dark)",
					content: siteMeta.themeColor,
				},
				{ name: "mobile-web-app-capable", content: "yes" },
				{ name: "apple-mobile-web-app-capable", content: "yes" },
				{
					name: "apple-mobile-web-app-title",
					content: brand.name,
				},
				{
					name: "apple-mobile-web-app-status-bar-style",
					content: "black-translucent",
				},
				{
					property: "og:locale",
					content: siteMeta.locale,
				},
				{
					property: "og:type",
					content: "website",
				},
				{
					property: "og:site_name",
					content: siteMeta.title,
				},
				{
					property: "og:image",
					content: `${conferenceConfig.appUrl}/og-image.png`,
				},
				{
					name: "twitter:card",
					content: "summary_large_image",
				},
			],
			links: [
				{ rel: "preload", as: "style", href: appCss },
				{ rel: "stylesheet", href: appCss },
				{
					rel: "preconnect",
					href: "https://images.s3rve.co.uk",
					crossOrigin: "anonymous",
				},
				{ rel: "dns-prefetch", href: "https://images.s3rve.co.uk" },
				{ rel: "manifest", href: "/manifest.webmanifest" },
				{ rel: "icon", href: "/favicon.ico" },
				{ rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
			],
		}),
		loader: async () => {
			const user = import.meta.env.SSR ? await getSession() : null;
			return { user };
		},
		component: RootComponent,
	},
);

function RootComponent() {
	const { queryClient } = Route.useRouteContext();
	const { user } = Route.useLoaderData();
	useScrollRestorationRetry();

	return (
		<QueryClientProvider client={queryClient}>
			<TooltipProvider>
				<PlayerProvider>
					<AuthSnapshotProvider user={user ?? null}>
						<RootDocument>
							<Outlet />
						</RootDocument>
					</AuthSnapshotProvider>
				</PlayerProvider>
			</TooltipProvider>
		</QueryClientProvider>
	);
}

function RootDocument({ children }: { readonly children: React.ReactNode }) {
	return (
		<html lang="en" suppressHydrationWarning>
			<head>
				<ThemeScript />
				<HeadContent />
				<CanonicalMetadata />
			</head>
			<body
				className={cn(
					"min-h-screen bg-background font-sans antialiased",
					"--font-sans",
					"--font-heading",
				)}
			>
				<a
					href="#main-content"
					className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
				>
					Skip to main content
				</a>
				<main id="main-content" className="flex min-h-screen flex-col">
					<Header />
					<BookmarkConflictNotice />
					{/* <AppNotice /> */}
					<div className="container flex-1">
						{children}
						<Toaster />
					</div>
					<BottomTabNav items={navItems} />
					<Footer />
					<DevelopmentTools />
					<OfflineIndicator />
					<ServiceWorkerUpdater />
					<InstallPrompt />
					<FloatingPlayer />
					<VideoPortal />
					<VideoProgressTracker />
				</main>

				<ScriptOnce>
					{`(async () => {
              if ('serviceWorker' in navigator) {
                const registration = await navigator.serviceWorker.register('/sw.js');
                
                registration.addEventListener('updatefound', () => {
                  const newWorker = registration.installing;
                  newWorker.addEventListener('statechange', () => {
                    if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                      dispatchEvent(new CustomEvent('swUpdated'));
                    }
                  });
                });
                const checkForUpdate = () => { registration.update().catch(() => {}); };
                window.addEventListener('focus', checkForUpdate);
                setInterval(checkForUpdate, 60 * 60 * 1000);
              }
            })();`}
				</ScriptOnce>

				<Scripts />
			</body>
		</html>
	);
}
