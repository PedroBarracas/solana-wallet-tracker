import * as fs from "fs";
import { TransactionInfo, TransactionType } from "./types";
import { LOG_FILE_PATH } from "./constants";

export function logToFile(message: string): void {
    const timestamp = new Date().toISOString();
    fs.appendFile(LOG_FILE_PATH, `${timestamp} - ${message}\n`, (err) => {
        if (err) {
            console.error("Failed to write to log file:", err.message);
        }
    });
}

function formatTransactionMessage(txInfo: TransactionInfo): string {
    switch (txInfo.type) {
        case TransactionType.BUY:
        case TransactionType.SELL:
            return `${txInfo.signature}: ${txInfo.type} ${txInfo.details.amount} of ${txInfo.details.mint} for ${txInfo.details.solAmount} SOL on ${txInfo.details.platform} at ${txInfo.details.marketcap} marketcap`;

        case TransactionType.TRANSFER:
            if (txInfo.details.transfer) {
                return `${txInfo.signature}: TRANSFER ${txInfo.details.transfer.tokenAmount} of ${txInfo.details.transfer.token} from ${txInfo.details.transfer.from} to ${txInfo.details.transfer.to}`;
            }
            return `${txInfo.signature}: TRANSFER transaction details missing`;

        case TransactionType.MINT:
            return `${txInfo.signature}: MINT ${txInfo.details.mint}`;

        default:
            return `${txInfo.signature}: Transaction type not recognized or not processed`;
    }
}

export function logTransactionToConsole(txInfo: TransactionInfo): void {
    console.log(formatTransactionMessage(txInfo));
}

export function logTransactionToFile(txInfo: TransactionInfo): void {
    logToFile(formatTransactionMessage(txInfo));
}
