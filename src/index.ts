import * as dotenv from "dotenv";
import { Connection } from "@solana/web3.js";
import { TrackedWallet } from "./types";
import { WALLETS_FILE_PATH } from "./constants";
import { logToFile } from "./logger";
import { loadWallets } from "./wallets";
import { fetchTransactions } from "./helius";
import { processTransactions } from "./transaction";

dotenv.config();

async function checkTransactions(connection: Connection, wallet: TrackedWallet): Promise<string | null> {
    try {
        const signaturesInfo = wallet.lastSignature
            ? await connection.getSignaturesForAddress(wallet.walletPub, { until: wallet.lastSignature, limit: 100 }, "confirmed")
            : await connection.getSignaturesForAddress(wallet.walletPub, { limit: 1 }, "confirmed");

        const signatures = signaturesInfo.map(s => s.signature);
        if (signatures.length === 0) return wallet.lastSignature;

        logToFile(`Signatures found for ${wallet.address}: ${signatures.join(", ")}`);

        const transactions = await fetchTransactions(signatures);
        await processTransactions(connection, transactions, wallet);

        return signatures[0];
    } catch (error) {
        logToFile(`ERROR - While checking transactions for ${wallet.address}: ${error}`);
        return null;
    }
}

function subscribeToWallet(connection: Connection, wallet: TrackedWallet): void {
    connection.onAccountChange(wallet.walletPub, async () => {
        if (wallet.isProcessing) return;
        logToFile(`Account change detected for ${wallet.address}`);
        wallet.isProcessing = true;

        try {
            const newSignature = await checkTransactions(connection, wallet);
            if (newSignature) {
                wallet.lastSignature = newSignature;
            }
        } catch (error) {
            logToFile(`ERROR - Processing wallet ${wallet.address}: ${error}`);
        } finally {
            wallet.isProcessing = false;
        }
    });
}

async function main(): Promise<void> {
    if (!process.env.HELIUS_RPC_URL) {
        console.error("Please set HELIUS_RPC_URL in .env file");
        console.error("Example: HELIUS_RPC_URL=https://mainnet.helius-rpc.com/?api-key=<your api key>");
        console.error("Get one at: https://www.helius.dev");
        return;
    }

    const connection = new Connection(process.env.HELIUS_RPC_URL, "processed");
    const wallets = loadWallets(WALLETS_FILE_PATH);

    if (wallets.length === 0) {
        console.error("No wallets loaded. Check your wallets file.");
        return;
    }

    console.log(`Tracking ${wallets.length} wallets...`);

    for (const wallet of wallets) {
        subscribeToWallet(connection, wallet);
    }
}

main();
