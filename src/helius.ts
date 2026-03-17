import { Connection, PublicKey } from "@solana/web3.js";
import { getMint } from "@solana/spl-token";
import { HeliusTokenInfo, HeliusTransaction } from "./types";
import { logToFile } from "./logger";

export async function fetchTransactions(signatures: string[]): Promise<HeliusTransaction[]> {
    const res = await fetch(
        `https://api.helius.xyz/v0/transactions?api-key=${process.env.HELIUS_KEY}&commitment=confirmed`,
        {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ transactions: signatures }),
        }
    );

    if (!res.ok) {
        throw new Error(`Helius API error: ${res.status}`);
    }

    return res.json();
}

export async function getTokenInfo(mintAddress: string): Promise<HeliusTokenInfo | null> {
    try {
        const response = await fetch(
            `https://mainnet.helius-rpc.com/?api-key=${process.env.HELIUS_KEY}`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    jsonrpc: "2.0",
                    id: "getAsset",
                    method: "getAsset",
                    params: { id: mintAddress },
                }),
            }
        );

        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }

        return await response.json();
    } catch (error) {
        logToFile(`ERROR - Fetching token info for ${mintAddress}: ${error}`);
        return null;
    }
}

export async function getTotalSupply(connection: Connection, mintAddress: string): Promise<bigint | undefined> {
    try {
        const mintInfo = await getMint(connection, new PublicKey(mintAddress));
        return mintInfo.supply / BigInt(10 ** mintInfo.decimals);
    } catch (error) {
        logToFile(`ERROR - Fetching token supply for ${mintAddress}: ${error}`);
    }
}
