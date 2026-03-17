import { PublicKey } from "@solana/web3.js";

export enum TransactionType {
    BUY = 'BUY',
    SELL = 'SELL',
    TRANSFER = 'TRANSFER',
    MINT = 'MINT',
    NULL = 'NULL'
}

export enum TransactionPlatform {
    PUMP = 'PUMP',
    RAYDIUM = 'RAYDIUM',
    MOON = 'MOON',
    NULL = 'NULL'
}

export interface TransferDetails {
    from: string;
    to: string;
    token: string;
    tokenAmount: string;
}

export interface TransactionDetails {
    signer?: string;
    amount?: string;
    mint?: string;
    mintName?: string;
    solAmount?: number;
    platform?: TransactionPlatform;
    marketcap?: string;
    transfer?: TransferDetails;
}

export interface TransactionInfo {
    signature: string;
    type: TransactionType;
    details: TransactionDetails;
}

export interface TrackedWallet {
    name: string;
    address: string;
    emoji: string;
    tags: string[];
    walletPub: PublicKey;
    lastSignature: string | null;
    isProcessing: boolean;
}

export interface HeliusTokenInfo {
    result: {
        content: {
            metadata: {
                description: string;
                name: string;
                symbol: string;
                token_standard: string;
            };
        };
        token_info: {
            supply: number;
            decimals: number;
            token_program: string;
        };
    };
}

export interface HeliusTokenTransfer {
    mint: string;
    fromTokenAccount: string;
    fromUserAccount: string;
    toUserAccount: string;
    tokenAmount: number;
}

export interface HeliusNativeTransfer {
    fromUserAccount: string;
    toUserAccount: string;
    amount: number;
}

export interface HeliusAccountData {
    account: string;
    nativeBalanceChange: number;
}

export interface HeliusInstruction {
    programId: string;
}

export interface HeliusTransaction {
    signature: string;
    feePayer: string;
    tokenTransfers: HeliusTokenTransfer[];
    nativeTransfers: HeliusNativeTransfer[];
    accountData: HeliusAccountData[];
    instructions: HeliusInstruction[];
}
