((config) => {
	importScripts(
		"https://storage.googleapis.com/workbox-cdn/releases/7.0.0/workbox-sw.js",
	);
	const { registerRoute, NavigationRoute, setDefaultHandler, setCatchHandler } =
		workbox.routing;
	const { StaleWhileRevalidate, CacheFirst, NetworkOnly } = workbox.strategies;
	const { CacheableResponsePlugin } = workbox.cacheableResponse;
	const { ExpirationPlugin } = workbox.expiration;
	workbox.core.setCacheNameDetails({ prefix: config.cachePrefix });

	self.addEventListener("message", (event) => {
		if (event.data?.type === "SKIP_WAITING") {
			self.skipWaiting();
		}
	});
	self.addEventListener("install", () => self.skipWaiting());

	setCatchHandler(async ({ request }) => {
		const url = new URL(request.url);
		if (
			request.destination === "document" &&
			url.origin === self.location.origin &&
			!/^\/(?:api|_serverFn)(?:\/|$)/.test(url.pathname)
		) {
			const offline = await workbox.precaching.matchPrecache("/offline");
			if (offline) {
				return url.pathname === "/offline"
					? offline
					: Response.redirect(new URL("/offline", self.location.origin).href);
			}
		}
		return Response.error();
	});

	registerRoute(
		({ url }) => url.hostname === "avatars.githubusercontent.com",
		new CacheFirst({
			cacheName: `${config.cachePrefix}-github-avatars`,
			plugins: [
				new CacheableResponsePlugin({ statuses: [0, 200] }),
				new ExpirationPlugin({
					maxEntries: 100,
					maxAgeSeconds: 7 * 24 * 60 * 60,
				}),
			],
		}),
	);
	registerRoute(
		({ url }) => url.hostname === "images.s3rve.co.uk",
		new CacheFirst({
			cacheName: `${config.cachePrefix}-resized-images`,
			plugins: [
				new CacheableResponsePlugin({ statuses: [0, 200] }),
				new ExpirationPlugin({
					maxEntries: 200,
					maxAgeSeconds: 7 * 24 * 60 * 60,
				}),
			],
		}),
	);
	registerRoute(
		new NavigationRoute(
			new NetworkOnly({
				networkTimeoutSeconds: 4,
				plugins: [
					{
						fetchDidSucceed: async ({ response }) => {
							if (response.status >= 500) {
								throw new Error("Page unavailable");
							}
							return response;
						},
					},
				],
			}),
			{ denylist: [/^\/(?:api|_serverFn|offline)(?:\/|\?|$)/] },
		),
	);
	const validateSchedule = async ({ response }) => {
		if (!response.ok || response.headers.get("x-tss-serialized") !== "true") {
			throw new Error("Schedule unavailable");
		}
		return response;
	};
	registerRoute(
		({ url }) =>
			url.origin === self.location.origin &&
			url.pathname === config.schedulePath,
		new StaleWhileRevalidate({
			cacheName: `${config.cachePrefix}-schedule`,
			plugins: [
				new CacheableResponsePlugin({ statuses: [200] }),
				{
					cachedResponseWillBeUsed: async ({ request, cachedResponse }) =>
						cachedResponse ?? workbox.precaching.matchPrecache(request.url),
					fetchDidSucceed: validateSchedule,
				},
			],
		}),
	);
	workbox.precaching.addPlugins([
		{
			fetchDidSucceed: async ({ request, response }) =>
				new URL(request.url).pathname === config.schedulePath
					? validateSchedule({ response })
					: response,
			requestWillFetch: async ({ request }) => {
				const headers = new Headers(request.headers);
				if (new URL(request.url).pathname === config.schedulePath) {
					headers.set("x-tsr-serverFn", "true");
					headers.set("accept", "application/json");
				}
				return new Request(request, { credentials: "omit", headers });
			},
		},
	]);
	workbox.precaching.precacheAndRoute(
		config.urls.map((url) => ({
			url,
			revision: config.assetRevisions[url] ?? config.revision,
		})),
	);
	setDefaultHandler(new NetworkOnly());

	self.addEventListener("activate", (event) => {
		const legacyCaches = [
			"github-avatars",
			"resized-images",
			"navigations",
			`${config.cachePrefix}-navigations`,
			"server-functions",
			`${config.cachePrefix}-server-functions`,
		];
		event.waitUntil(
			Promise.all([
				self.clients.claim(),
				caches
					.keys()
					.then((names) =>
						Promise.all(
							names
								.filter(
									(name) =>
										name.startsWith("fosdem-pwa-") ||
										name.startsWith("workbox-") ||
										legacyCaches.includes(name),
								)
								.map((name) => caches.delete(name)),
						),
					),
			]),
		);
	});

	self.addEventListener("push", (event) => {
		if (!event.data) {
			return;
		}

		const data = event.data.json();
		event.waitUntil(
			self.registration.showNotification(data.title, {
				body: data.body,
				icon: "/icons/android-chrome-192x192.png",
				badge: "/icons/android-chrome-72x72.png",
				data: data.url,
			}),
		);
	});
	self.addEventListener("notificationclick", (event) => {
		event.notification.close();

		if (event.notification.data) {
			event.waitUntil(self.clients.openWindow(event.notification.data));
		}
	});
	self.addEventListener("sync", (event) => {
		if (event.tag !== "bookmark-sync") {
			return;
		}

		event.waitUntil(
			self.clients.matchAll().then((clients) => {
				for (const client of clients) {
					client.postMessage({ type: "TRIGGER_BACKGROUND_SYNC" });
				}
			}),
		);
	});
})(self.__SERVICE_WORKER_CONFIG__);
