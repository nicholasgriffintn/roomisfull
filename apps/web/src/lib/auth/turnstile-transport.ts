import {
	createBrowserAuthTransport,
	type AuthRequest,
	type AuthTransport,
} from "@ngriffin_uk/auth-react";

export const turnstileAuthTransport: AuthTransport = {
	async execute(request: AuthRequest) {
		if (!navigator.onLine) {
			throw new Error("Connect to the internet to continue.");
		}
		const transport = createBrowserAuthTransport({
			request: async (url, init) => {
				const signal = AbortSignal.timeout(15000);
				try {
					return await fetch(url, { ...init, signal });
				} catch (error) {
					if (signal.aborted || error instanceof TypeError) {
						throw new Error(
							"Could not reach the sign-in service. Check your connection and try again.",
						);
					}
					throw error;
				}
			},
		});
		if (request.action !== "start_oauth") {
			return transport.execute(request);
		}
		const turnstileToken = document
			.querySelector<HTMLInputElement>('input[name="cf-turnstile-response"]')
			?.value.trim();
		if (!turnstileToken) {
			throw new Error("Complete the verification challenge before continuing.");
		}
		try {
			return await transport.execute({
				...request,
				values: {
					...request.values,
					turnstileToken,
				},
			});
		} catch (cause) {
			window.turnstile?.reset();
			throw cause;
		}
	},
};
