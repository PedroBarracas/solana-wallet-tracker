import { Connection } from "@solana/web3.js";
import { TransactionPlatform } from "./types";
import { logToFile } from "./logger";
import { formatMarketCap } from "./formatter";
import { getTotalSupply } from "./helius";
import { FALLBACK_SOL_PRICE_USD, USDC_ADDRESS } from "./constants";

async function fetchWithAuth(url: string): Promise<number | null> {
    try {
        if (!process.env.BLOXROUTE_AUTH) {
            throw new Error("BLOXROUTE_AUTH env variable is required");
        }

        const response = await fetch(url, {
            method: "GET",
            headers: {
                Authorization: process.env.BLOXROUTE_AUTH,
                "Content-Type": "application/json",
            },
        });

        if (!response.ok) {
            logToFile(`WARN - BloXroute API returned ${response.status} for ${url}`);
            return null;
        }

        const parsedResp = await response.json();
        return parsedResp.routes?.[0]?.outAmount || null;
    } catch (error) {
        logToFile(`ERROR - Fetching price from ${url}: ${error}`);
        return null;
    }
}

export async function fetchSolanaPrice(): Promise<number> {
    const url = "https://ny.solana.dex.blxrbdn.com/api/v2/raydium/quotes?inToken=SOL&outToken=USDC&inAmount=1&slippage=0.1";
    const result = await fetchWithAuth(url);
    if (result === null) {
        logToFile(`WARN - Using fallback SOL price: $${FALLBACK_SOL_PRICE_USD}`);
        return FALLBACK_SOL_PRICE_USD;
    }
    return result;
}

export async function fetchSOLSplPrice(
    platform: TransactionPlatform | undefined,
    tokenMint: string | undefined,
    tokenAmount: string | undefined
): Promise<number> {
    if (tokenMint === USDC_ADDRESS) {
        return tokenAmount ? Number(tokenAmount) || 0 : 0;
    }

    const raydiumUrl = `https://ny.solana.dex.blxrbdn.com/api/v2/raydium/quotes?inToken=${tokenMint}&outToken=SOL&inAmount=${tokenAmount}&slippage=0.1`;
    const pumpUrl = `https://pump-uk.solana.dex.blxrbdn.com/api/v2/pumpfun/quotes?inToken=${tokenMint}&outToken=SOL&inAmount=${tokenAmount}&slippage=0.1`;

    if (!platform && tokenMint) {
        const [raydiumResult, pumpResult] = await Promise.all([
            fetchWithAuth(raydiumUrl),
            fetchWithAuth(pumpUrl),
        ]);
        return raydiumResult || pumpResult || 0;
    }

    const url = platform === TransactionPlatform.PUMP ? pumpUrl : raydiumUrl;
    const result = await fetchWithAuth(url);
    return result || 0;
}

export async function getMarketcap(
    connection: Connection,
    mintAddress: string,
    tokenAmount: number,
    solBalanceChange: number
): Promise<string> {
    const solanaPriceUsd = await fetchSolanaPrice();
    const totalSupply = await getTotalSupply(connection, mintAddress);

    if (!totalSupply) {
        logToFile(`ERROR - Invalid token supply for ${mintAddress}`);
        return "N/A";
    }

    const marketcap = (solBalanceChange / tokenAmount) * Number(totalSupply) * solanaPriceUsd;
    return formatMarketCap(marketcap);
}
