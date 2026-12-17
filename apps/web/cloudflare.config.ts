import { bindings, defineConfig, type WorkerConfig } from "cf/config";

const sharedWorkerConfig = {
	compatibilityDate: "2026-08-28",
	compatibilityFlags: ["nodejs_compat"],
	entrypoint: "src/server.ts",
	workersDev: false,
	previewUrls: false,
	placement: { mode: "smart" },
	observability: { enabled: false },
	assets: { runWorkerFirst: true },
} satisfies Partial<WorkerConfig>;

export default defineConfig(({ mode }) => {
	const isFosdem = mode === "fosdem";

	return {
		worker: {
			...sharedWorkerConfig,
			name: isFosdem ? "fosdempwa" : "roomisfull",
			domains: isFosdem
				? ["fosdempwa.com", "www.fosdempwa.com", "fosdem.roomisfull.app"]
				: [
						"roomisfull.app",
						"roomisfull.com",
						"www.roomisfull.app",
						"www.roomisfull.com",
					],
			env: isFosdem
				? {
						KV_CACHING_ENABLED: bindings.json(true),
						CF_PAGES_URL: bindings.text("https://fosdempwa.com"),
						NODE_ENV: bindings.text("production"),
						DB: bindings.d1({
							name: "fosdem",
							id: "a9e2ef23-b95b-49e4-b1aa-5abc2bd26152",
							dev: { remote: false },
						}),
						KV: bindings.kv({
							id: "eaa0ebf8ad2e4c9da021aeffc43f74b4",
							dev: { remote: false },
						}),
						ASSETS: bindings.assets(),
					}
				: { ASSETS: bindings.assets() },
		},
	};
});
