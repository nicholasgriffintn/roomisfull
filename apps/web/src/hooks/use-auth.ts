"use client";

import { turnstileAuthTransport } from "~/lib/auth/turnstile-transport";
import { toast } from "~/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useSession } from "~/hooks/use-session";
import { buildHomeLink } from "~/lib/link-builder";
import { disableSync, lockNotesVault } from "~/lib/localStorage";
import { sessionQueryKeys } from "~/lib/query-keys";

export function useAuth() {
	const queryClient = useQueryClient();
	const navigate = useNavigate();

	const { data: user, isLoading } = useSession();

	const logout = useMutation({
		mutationKey: ["logout"],
		networkMode: "always",
		onError: () => {
			toast({
				title: "Could not sign out",
				description: "Check your connection and try again.",
				variant: "destructive",
			});
		},
		mutationFn: async () => {
			await turnstileAuthTransport.execute({ action: "sign_out" });
		},
		onSuccess: async () => {
			await queryClient.cancelQueries({ queryKey: sessionQueryKeys.auth });
			disableSync();
			lockNotesVault();
			queryClient.removeQueries({ queryKey: ["bookmarks"] });
			queryClient.setQueryData(sessionQueryKeys.auth, null);
			navigate(buildHomeLink());
		},
	});

	return {
		user,
		loading: isLoading,
		logout: logout.mutate,
	};
}
