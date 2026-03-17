import * as fs from "fs";
import { PublicKey } from "@solana/web3.js";
import { TrackedWallet } from "./types";

export function loadWallets(filePath: string): TrackedWallet[] {
    try {
        const data = fs.readFileSync(filePath, "utf8");
        const wallets = JSON.parse(data);

        if (!Array.isArray(wallets)) {
            throw new Error("Invalid file format: Expected an array");
        }

        return wallets.map(wallet => ({
            name: wallet.name,
            address: wallet.address,
            emoji: wallet.emoji,
            tags: wallet.tags,
            walletPub: new PublicKey(wallet.address),
            lastSignature: null,
            isProcessing: false,
        }));
    } catch (error) {
        console.error("Error reading wallets file:", error);
        return [];
    }
}
