import { Connection, LAMPORTS_PER_SOL } from "@solana/web3.js";
import {
    HeliusTransaction,
    TransactionInfo,
    TransactionType,
    TransactionPlatform,
    TransferDetails,
    TrackedWallet,
} from "./types";
import {
    WSOL_ADDRESS,
    MOON_PROGRAM_ID,
    RAYDIUM_PROGRAM_ID,
    PUMP_PROGRAM_ID,
    EXCLUDED_BUY_TOKENS,
    EXCLUDED_TRANSFER_TOKENS,
    MIN_SOL_TRANSFER_AMOUNT,
    MIN_SPL_TRANSFER_SOL_VALUE,
} from "./constants";
import { getTokenInfo } from "./helius";
import { getMarketcap } from "./price";
import { fetchSOLSplPrice } from "./price";
import { logToFile } from "./logger";
import { logTransactionToFile } from "./logger";
import { sendTransactionToDiscord } from "./discord";

const processedSignatures = new Set<string>();

// --- Detection helpers ---

function detectSolTransfer(tx: HeliusTransaction): TransferDetails | null {
    if (tx.tokenTransfers.length === 0 && tx.nativeTransfers.length !== 0) {
        const transfer = tx.nativeTransfers[0];
        return {
            from: transfer.fromUserAccount,
            to: transfer.toUserAccount,
            token: "SOL",
            tokenAmount: (transfer.amount / LAMPORTS_PER_SOL).toFixed(2),
        };
    }
    return null;
}

function detectSplTransferToExistingAccount(tx: HeliusTransaction, tokenTransfer: HeliusTransaction["tokenTransfers"][0]): TransferDetails | null {
    if (tx.tokenTransfers.length !== 0 && tx.nativeTransfers.length === 0) {
        return {
            from: tokenTransfer.fromUserAccount,
            to: tokenTransfer.toUserAccount,
            token: tokenTransfer.mint,
            tokenAmount: String(tokenTransfer.tokenAmount),
        };
    }
    return null;
}

function detectSplTransferToNewAccount(tx: HeliusTransaction, signerAddr: string, tokenTransfer: HeliusTransaction["tokenTransfers"][0]): TransferDetails | null {
    const signerAccount = tx.accountData.find(a => a.account === signerAddr);
    if (!signerAccount) return null;

    const signerLostSol = signerAccount.nativeBalanceChange < 0;
    const signerReceivedNoSpl = !tx.tokenTransfers.some(t => t.toUserAccount === signerAddr);

    if (tx.tokenTransfers.length !== 0 && signerLostSol && signerReceivedNoSpl) {
        return {
            from: tokenTransfer.fromUserAccount,
            to: tokenTransfer.toUserAccount,
            token: tokenTransfer.mint,
            tokenAmount: String(tokenTransfer.tokenAmount),
        };
    }
    return null;
}

function hasEmptySourceTransfer(tx: HeliusTransaction): boolean {
    return tx.tokenTransfers.some(t => t.fromTokenAccount === "" && t.fromUserAccount === "");
}

function hasProgramInstruction(tx: HeliusTransaction, programId: string): boolean {
    return tx.instructions.some(i => i.programId === programId);
}

function hasProgramInAccountData(tx: HeliusTransaction, programId: string): boolean {
    return tx.accountData.some(a => a.account === programId);
}

function detectPlatform(tx: HeliusTransaction): TransactionPlatform {
    if (hasProgramInAccountData(tx, RAYDIUM_PROGRAM_ID)) return TransactionPlatform.RAYDIUM;
    if (hasProgramInAccountData(tx, PUMP_PROGRAM_ID)) return TransactionPlatform.PUMP;
    if (hasProgramInAccountData(tx, MOON_PROGRAM_ID)) return TransactionPlatform.MOON;
    return TransactionPlatform.NULL;
}

// --- Main detection ---

export async function detectTransactionType(connection: Connection, tx: HeliusTransaction): Promise<TransactionInfo> {
    const info: TransactionInfo = {
        signature: tx.signature,
        type: TransactionType.NULL,
        details: {},
    };

    const signerAddr = tx.feePayer;

    // SOL transfer
    const solTransfer = detectSolTransfer(tx);
    if (solTransfer) {
        info.type = TransactionType.TRANSFER;
        info.details.transfer = solTransfer;
        return info;
    }

    // Find the non-WSOL token transfer
    const tokenTransfer = tx.tokenTransfers.find(t => t.mint !== WSOL_ADDRESS);
    if (!tokenTransfer) return info;

    const tokenInfo = await getTokenInfo(tokenTransfer.mint);
    info.details.mint = tokenTransfer.mint;
    info.details.mintName = tokenInfo?.result?.content?.metadata?.symbol;

    // SPL transfer to existing account
    const splTransfer = detectSplTransferToExistingAccount(tx, tokenTransfer);
    if (splTransfer) {
        info.type = TransactionType.TRANSFER;
        info.details.transfer = splTransfer;
        return info;
    }

    // SPL transfer to new account
    const splNewTransfer = detectSplTransferToNewAccount(tx, signerAddr, tokenTransfer);
    if (splNewTransfer) {
        info.type = TransactionType.TRANSFER;
        info.details.transfer = splNewTransfer;
        return info;
    }

    // Mint on Moon
    if (hasEmptySourceTransfer(tx) && hasProgramInstruction(tx, MOON_PROGRAM_ID)) {
        const mintTransfer = tx.tokenTransfers.find(t => t.fromTokenAccount === "" && t.fromUserAccount === "");
        info.type = TransactionType.MINT;
        info.details.mint = mintTransfer?.mint;
        return info;
    }

    // Mint on Pump
    if (hasEmptySourceTransfer(tx) && hasProgramInstruction(tx, PUMP_PROGRAM_ID)) {
        const mintTransfer = tx.tokenTransfers.find(t => t.fromTokenAccount === "" && t.fromUserAccount === "");
        info.type = TransactionType.MINT;
        info.details.mint = mintTransfer?.mint;
        return info;
    }

    // Swap (BUY / SELL)
    if (tx.tokenTransfers.length !== 0 && tx.nativeTransfers.length !== 0) {
        const isBuy = tx.tokenTransfers.some(t => t.fromUserAccount !== signerAddr && t.mint !== WSOL_ADDRESS);
        const signerAccount = tx.accountData.find(a => a.account === signerAddr);
        const solBalanceChange = signerAccount
            ? parseFloat((Math.abs(signerAccount.nativeBalanceChange) / LAMPORTS_PER_SOL).toFixed(2))
            : 0;

        const platform = detectPlatform(tx);
        const marketcap = await getMarketcap(connection, tokenTransfer.mint, tokenTransfer.tokenAmount, solBalanceChange);

        info.type = isBuy ? TransactionType.BUY : TransactionType.SELL;
        info.details.signer = signerAddr;
        info.details.amount = String(tokenTransfer.tokenAmount);
        info.details.mint = tokenTransfer.mint;
        info.details.solAmount = solBalanceChange;
        info.details.platform = platform;
        info.details.marketcap = marketcap;
        return info;
    }

    return info;
}

// --- Filtering ---

async function passesFilters(txInfo: TransactionInfo): Promise<boolean> {
    if (processedSignatures.has(txInfo.signature)) return false;

    switch (txInfo.type) {
        case TransactionType.BUY:
            if (txInfo.details.mint && EXCLUDED_BUY_TOKENS.includes(txInfo.details.mint)) return false;
            return true;

        case TransactionType.SELL:
            return true;

        case TransactionType.TRANSFER: {
            const token = txInfo.details.transfer?.token;
            if (token && EXCLUDED_TRANSFER_TOKENS.includes(token)) return false;

            if (token === "SOL") {
                return Number(txInfo.details.transfer?.tokenAmount) > MIN_SOL_TRANSFER_AMOUNT;
            }

            const solPrice = await fetchSOLSplPrice(
                txInfo.details.platform,
                txInfo.details.transfer?.token,
                txInfo.details.transfer?.tokenAmount
            );
            logToFile(`${txInfo.signature}: SOL value of transfer: ${solPrice}`);
            return solPrice > MIN_SPL_TRANSFER_SOL_VALUE;
        }

        case TransactionType.MINT:
            return true;

        default:
            return true;
    }
}

// --- Processing ---

export async function processTransactions(
    connection: Connection,
    transactions: HeliusTransaction[],
    wallet: TrackedWallet
): Promise<void> {
    for (const tx of transactions) {
        const txInfo = await detectTransactionType(connection, tx);
        const shouldNotify = await passesFilters(txInfo);

        if (shouldNotify) {
            await sendTransactionToDiscord(txInfo, wallet);
            processedSignatures.add(txInfo.signature);
        }

        logTransactionToFile(txInfo);
    }
}
