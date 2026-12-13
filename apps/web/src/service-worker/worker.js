((config) => {
	importScripts(
		"https://storage.googleapis.com/workbox-cdn/releases/7.0.0/workbox-sw.js",
	);
	const { registerRoute, NavigationRoute, setDefaultHandler, setCatchHandler } =
		workbox.routing;
	const { StaleWhileRevalidate, CacheFirst, NetworkOnly, NetworkFirst } =
		workbox.strategies;
	const { CacheableResponsePlugin } = workbox.cacheableResponse;
	const { ExpirationPlugin } = workbox.expiration;
	workbox.core.setCacheNameDetails({ prefix: config.cachePrefix });

	self.addEventListener("message", (event) => {
		if (event.data?.type === "SKIP_WAITING") {
			self.skipWaiting();
		}
	});
	self.addEventListener("install", () => self.skipWaiting());

	const pagesCacheName = `${config.cachePrefix}-pages-${config.revision}`;

	setCatchHandler(async ({ request }) => {
		const url = new URL(request.url);
		if (
			request.destination === "document" &&
			url.origin === self.location.origin &&
			!/^\/(?:api|_serverFn)(?:\/|$)/.test(url.pathname)
		) {
			if (url.pathname === "/offline") {
				const offline = await workbox.precaching.matchPrecache("/offline");
				if (offline) {
					return offline;
				}
			}
			const shell = await workbox.precaching.matchPrecache("/");
			if (shell) {
				return shell;
			}
			const offline = await workbox.precaching.matchPrecache("/offline");
			if (offline) {
				const offlineUrl = new URL("/offline", self.location.origin);
				offlineUrl.searchParams.set(
					"from",
					`${url.pathname}${url.search}`,
				);
				return Response.redirect(offlineUrl.href);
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
		({ url }) => url.hostname === "tile.openstreetmap.org",
		new CacheFirst({
			cacheName: `${config.cachePrefix}-map-tiles`,
			plugins: [
				new CacheableResponsePlugin({ statuses: [0, 200] }),
				new ExpirationPlugin({
					maxEntries: 64,
					maxAgeSeconds: 30 * 24 * 60 * 60,
				}),
			],
		}),
	);
	registerRoute(
		new NavigationRoute(
			new NetworkFirst({
				cacheName: pagesCacheName,
				networkTimeoutSeconds: 4,
				plugins: [
					new CacheableResponsePlugin({ statuses: [200] }),
					new ExpirationPlugin({
						maxEntries: 50,
						maxAgeSeconds: 7 * 24 * 60 * 60,
					}),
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
										(name.startsWith(`${config.cachePrefix}-pages-`) &&
											name !== pagesCacheName) ||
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

		let data;
		try {
			data = event.data.json();
		} catch {
			data = { title: config.cachePrefix, body: event.data.text() };
		}
		const tag =
			data.tag ??
			(data.url ? new URL(data.url, self.location.origin).pathname : data.title);
		event.waitUntil(
			self.registration.showNotification(data.title, {
				body: data.body,
				icon: "/icons/android-chrome-192x192.png",
				badge: "/icons/android-chrome-72x72.png",
				tag,
				timestamp: Date.now(),
				data: data.url,
			}),
		);
	});
	self.addEventListener("notificationclick", (event) => {
		event.notification.close();

		const target = event.notification.data;
		if (!target) {
			return;
		}
		event.waitUntil(
			(async () => {
				const clients = await self.clients.matchAll({
					type: "window",
					includeUncontrolled: true,
				});
				let targetPath = target;
				try {
					targetPath = new URL(target, self.location.origin).pathname;
				} catch {
					targetPath = target;
				}
				const existing = clients.find((client) => {
					try {
						return new URL(client.url).pathname === targetPath;
					} catch {
						return false;
					}
				});
				if (existing) {
					await existing.focus();
					if ("navigate" in existing) {
						await existing.navigate(target).catch(() => undefined);
					}
					return;
				}
				await self.clients.openWindow(target);
			})(),
		);
	});
	self.addEventListener("pushsubscriptionchange", (event) => {
		event.waitUntil(
			(async () => {
				const applicationServerKey =
					event.oldSubscription?.options?.applicationServerKey;
				if (!applicationServerKey) {
					return;
				}
				const subscription = await self.registration.pushManager
					.subscribe({ userVisibleOnly: true, applicationServerKey })
					.catch(() => null);
				if (!subscription) {
					return;
				}
				const clients = await self.clients.matchAll({
					type: "window",
					includeUncontrolled: true,
				});
				for (const client of clients) {
					client.postMessage({
						type: "PUSH_SUBSCRIPTION_CHANGED",
						subscription: subscription.toJSON(),
					});
				}
			})(),
		);
	});
	self.addEventListener("sync", (event) => {
		if (event.tag !== "bookmark-sync" && event.tag !== "note-sync") {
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
