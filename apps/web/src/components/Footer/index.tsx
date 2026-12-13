import { brand, conferenceConfig } from "@roomisfull/conference";
import { Link } from "@tanstack/react-router";

import { Icons } from "~/components/shared/Icons";
import { YearSelector } from "~/components/Footer/YearSelector";

export function Footer() {
	return (
		<footer className="md:border-t pb-16 lg:pb-0 [padding-bottom:calc(4rem+constant(safe-area-inset-bottom))] [padding-bottom:calc(4rem+env(safe-area-inset-bottom))] lg:[padding-bottom:0px]">
			<div className="container">
				<div className="flex flex-col gap-6 py-6 md:gap-0">
					<div className="flex flex-col items-center justify-between md:flex-row">
						<div className="flex items-center space-x-3">
							<Icons.logo className="h-8 w-8" width="32" height="32" />
							<span className="font-medium">{brand.name}</span>
						</div>

						<div className="scale-90 pt-4 md:pt-0">
							<YearSelector id="footer-year-select" />
						</div>
					</div>

					<div className="flex flex-wrap md:mt-4 items-center justify-center md:items-start md:justify-start gap-x-2 gap-y-4 md:gap-y-0 text-sm text-muted-foreground">
						<span>Using data from</span>
						<a
							href={conferenceConfig.website}
							target="_blank"
							rel="noreferrer"
							className="font-medium text-foreground hover:underline"
						>
							{conferenceConfig.name}
						</a>
						<span>•</span>
						<span>Hosted on</span>
						<a
							href="https://www.cloudflare.com/"
							target="_blank"
							rel="noreferrer"
							className="font-medium text-foreground hover:underline"
						>
							Cloudflare
						</a>
						<span>•</span>
						<Link
							to="/privacy"
							className="font-medium text-foreground hover:underline"
						>
							Privacy
						</Link>
						<span>•</span>
						<Link
							to="/terms"
							className="font-medium text-foreground hover:underline"
						>
							Terms
						</Link>
						<span>•</span>
						<a
							href="https://github.com/nicholasgriffintn/roomisfull"
							target="_blank"
							rel="noreferrer"
							className="font-medium text-foreground hover:underline"
						>
							Source Code
						</a>
						{conferenceConfig.integrations.statusUrl && (
							<>
								<span>•</span>
								<a
									href={conferenceConfig.integrations.statusUrl}
									target="_blank"
									rel="noreferrer"
									className="font-medium text-foreground hover:underline"
								>
									Status
								</a>
							</>
						)}
					</div>
				</div>
			</div>
		</footer>
	);
}
