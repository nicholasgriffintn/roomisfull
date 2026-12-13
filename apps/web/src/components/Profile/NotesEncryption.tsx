"use client";

import { lazy, Suspense, useState } from "react";
import { KeyRound, Lock, QrCode } from "lucide-react";

import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { toast } from "~/hooks/use-toast";
import { useNotesVault } from "~/hooks/use-notes-vault";

const QRCodeSVG = lazy(() =>
	import("qrcode.react").then((mod) => ({
		default: mod.QRCodeSVG,
	})),
);

interface PendingSetup {
	keyId: string;
	recoveryCode: string;
	wrappedForServer: string;
}

export function NotesEncryption() {
	const {
		status,
		keyId,
		beginEnable,
		confirmEnable,
		importWithCode,
		importWithTransfer,
		createBackupSecrets,
		migrateLegacyNotes,
		exportNotes,
	} = useNotesVault();
	const [pendingSetup, setPendingSetup] = useState<PendingSetup | null>(null);
	const [codeSaved, setCodeSaved] = useState(false);
	const [recoveryCodeInput, setRecoveryCodeInput] = useState("");
	const [transferInput, setTransferInput] = useState("");
	const [transferPayload, setTransferPayload] = useState<string | null>(null);
	const [busy, setBusy] = useState<string | null>(null);
	const [resetArmed, setResetArmed] = useState(false);

	const run = async (name: string, action: () => Promise<void>) => {
		setBusy(name);
		try {
			await action();
		} catch (error) {
			toast({
				title: "Something went wrong",
				description:
					error instanceof Error ? error.message : "Please try again.",
				variant: "destructive",
			});
		} finally {
			setBusy(null);
		}
	};

	const startSetup = () =>
		run("enable", async () => {
			const created = await beginEnable();
			setPendingSetup({
				keyId: created.keyId,
				recoveryCode: created.recoveryCode,
				wrappedForServer: created.wrappedForServer,
			});
			setCodeSaved(false);
			setResetArmed(false);
		});

	const confirmSetup = () =>
		run("confirm", async () => {
			if (!pendingSetup) {
				return;
			}
			await confirmEnable(pendingSetup.keyId, pendingSetup.wrappedForServer);
			setPendingSetup(null);
			setCodeSaved(false);
			toast({
				title: "Notes encryption is on",
				description: "New notes are now encrypted on this device.",
			});
		});

	const startRecoveryCodeRotation = () =>
		run("rotate", async () => {
			const secrets = await createBackupSecrets();
			if (!keyId) {
				throw new Error("Notes encryption is not set up on this device");
			}
			setPendingSetup({
				keyId,
				recoveryCode: secrets.newRecoveryCode,
				wrappedForServer: secrets.wrappedForServer,
			});
			setCodeSaved(false);
		});

	const showTransfer = () =>
		run("transfer", async () => {
			if (transferPayload) {
				setTransferPayload(null);
				return;
			}
			const secrets = await createBackupSecrets();
			setTransferPayload(secrets.transferPayload);
		});

	if (status === "loading") {
		return null;
	}

	return (
		<section className="space-y-4">
			<h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
				<Lock className="h-5 w-5" />
				Notes encryption
			</h2>

			{pendingSetup ? (
				<div className="space-y-3 rounded-lg border p-4">
					<p className="text-sm text-muted-foreground">
						Save this recovery code somewhere safe, like a password manager or
						printed copy. It is the only way to read your notes on a new device
						if this one is lost — we cannot reset it for you.
					</p>
					<p className="font-mono text-base break-all select-all">
						{pendingSetup.recoveryCode}
					</p>
					<label className="flex items-start gap-2 text-sm">
						<input
							type="checkbox"
							className="mt-1"
							checked={codeSaved}
							onChange={(event) => setCodeSaved(event.target.checked)}
						/>
						I have saved my recovery code somewhere safe.
					</label>
					<div className="flex gap-2">
						<Button
							onClick={confirmSetup}
							disabled={!codeSaved || busy === "confirm"}
						>
							{busy === "confirm" ? "Saving..." : "Turn on encryption"}
						</Button>
						<Button
							variant="outline"
							onClick={() => setPendingSetup(null)}
							disabled={busy === "confirm"}
						>
							Cancel
						</Button>
					</div>
				</div>
			) : status === "off" ? (
				<div className="space-y-3">
					<p className="text-sm text-muted-foreground">
						Off. When you turn this on, note text is encrypted on this device
						before it syncs — our servers only store unreadable ciphertext.
						Bookmarks, watch progress and notification preferences stay readable
						by the server because features like reminders and your public
						profile need them.
					</p>
					<Button onClick={startSetup} disabled={busy === "enable"}>
						<KeyRound className="h-4 w-4 mr-2" />
						{busy === "enable" ? "Setting up..." : "Turn on notes encryption"}
					</Button>
				</div>
			) : status === "locked" || status === "mismatch" ? (
				<div className="space-y-4">
					<p className="text-sm text-muted-foreground">
						{status === "locked"
							? "This account has encrypted notes, but this device does not have the key yet. Enter your recovery code, or paste a transfer code from another device."
							: "The encryption key on this device does not match this account's backup. Enter your recovery code to unlock the account's notes here."}
					</p>
					<div className="space-y-2">
						<Label htmlFor="recovery-code">Recovery code</Label>
						<div className="flex gap-2">
							<Input
								id="recovery-code"
								value={recoveryCodeInput}
								onChange={(event) => setRecoveryCodeInput(event.target.value)}
								placeholder="XXXX-XXXX-..."
								autoComplete="off"
							/>
							<Button
								onClick={() =>
									run("unlock-code", async () => {
										await importWithCode(recoveryCodeInput);
										setRecoveryCodeInput("");
										toast({ title: "Notes unlocked on this device" });
									})
								}
								disabled={!recoveryCodeInput.trim() || busy === "unlock-code"}
							>
								{busy === "unlock-code" ? "Unlocking..." : "Unlock"}
							</Button>
						</div>
					</div>
					<div className="space-y-2">
						<Label htmlFor="transfer-code">
							Transfer code from another device
						</Label>
						<div className="flex gap-2">
							<Input
								id="transfer-code"
								value={transferInput}
								onChange={(event) => setTransferInput(event.target.value)}
								placeholder="rif.transfer.v1...."
								autoComplete="off"
							/>
							<Button
								variant="outline"
								onClick={() =>
									run("unlock-transfer", async () => {
										await importWithTransfer(transferInput);
										setTransferInput("");
										toast({ title: "Notes unlocked on this device" });
									})
								}
								disabled={!transferInput.trim() || busy === "unlock-transfer"}
							>
								Import
							</Button>
						</div>
					</div>
					<Button
						variant="destructive"
						onClick={startSetup}
						disabled={busy === "enable"}
					>
						Start over with a new key
					</Button>
					<p className="text-xs text-muted-foreground">
						Starting over makes existing encrypted notes unreadable on every
						device. Export them first if you still have a device with the old
						key.
					</p>
				</div>
			) : (
				<div className="space-y-4">
					<p className="text-sm text-muted-foreground">
						{status === "active"
							? "On. Notes are encrypted on this device and a backup copy of the key is stored with your account, wrapped by your recovery code. Our servers cannot read your note text."
							: "On on this device, but there is no backup copy with your account yet. If this device is lost, your notes cannot be read on a new device. Create a recovery code to finish setup."}
					</p>

					{transferPayload && (
						<div className="space-y-2 rounded-lg border p-4">
							<p className="text-sm text-muted-foreground">
								Scan this QR code or paste the transfer code on your other
								device. Anyone with it can read your notes, so only share it
								with your own device.
							</p>
							<Suspense fallback={null}>
								<QRCodeSVG value={transferPayload} size={180} level="M" />
							</Suspense>
							<p className="font-mono text-xs break-all select-all">
								{transferPayload}
							</p>
						</div>
					)}

					<div className="flex flex-wrap gap-2">
						<Button
							variant="outline"
							onClick={showTransfer}
							disabled={busy === "transfer"}
						>
							<QrCode className="h-4 w-4 mr-2" />
							{transferPayload
								? "Hide transfer code"
								: "Transfer to another device"}
						</Button>
						<Button
							variant="outline"
							onClick={startRecoveryCodeRotation}
							disabled={busy === "rotate"}
						>
							<KeyRound className="h-4 w-4 mr-2" />
							{status === "active"
								? "Create a new recovery code"
								: "Create a recovery code"}
						</Button>
						<Button
							variant="outline"
							onClick={() =>
								run("migrate", async () => {
									const count = await migrateLegacyNotes();
									toast({
										title:
											count > 0
												? `Encrypted ${count} older notes`
												: "No older unencrypted notes found",
									});
								})
							}
							disabled={busy === "migrate"}
						>
							Encrypt older notes
						</Button>
						<Button
							variant="outline"
							onClick={() =>
								run("export", async () => {
									const result = await exportNotes();
									toast({
										title: `Exported ${result.exported} notes`,
										description:
											result.locked > 0
												? `${result.locked} notes are still locked on this device and were exported as ciphertext.`
												: undefined,
									});
								})
							}
							disabled={busy === "export"}
						>
							Export notes
						</Button>
					</div>

					<div className="space-y-2 border-t pt-4">
						{resetArmed ? (
							<>
								<p className="text-sm text-muted-foreground">
									Resetting creates a brand new key. Existing encrypted notes
									become unreadable everywhere unless you have exported them.
									Continue?
								</p>
								<div className="flex gap-2">
									<Button variant="destructive" onClick={startSetup}>
										Reset encryption key
									</Button>
									<Button
										variant="outline"
										onClick={() => setResetArmed(false)}
									>
										Cancel
									</Button>
								</div>
							</>
						) : (
							<Button
								variant="ghost"
								className="text-destructive hover:text-destructive"
								onClick={() => setResetArmed(true)}
							>
								Reset encryption key...
							</Button>
						)}
					</div>
				</div>
			)}
		</section>
	);
}
