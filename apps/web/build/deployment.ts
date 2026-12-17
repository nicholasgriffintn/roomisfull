import { getDeployment } from "@roomisfull/conference/deployment";

export function getBuildDeployment(mode: string) {
	return getDeployment(mode === "fosdem" ? mode : null);
}
