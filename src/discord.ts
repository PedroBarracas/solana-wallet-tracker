import { TrackedWallet, TransactionInfo, TransactionType } from "./types";
import { shortenAddress } from "./formatter";
import { logToFile } from "./logger";

function getTransactionEmoji(type: TransactionType): string {
    switch (type) {
        case TransactionType.BUY: return "🟢";
        case TransactionType.SELL: return "🔴";
        case TransactionType.TRANSFER: return "🔄";
        case TransactionType.MINT: return "🆕";
        default: return "⚪";
    }
}

function getTransactionColor(type: TransactionType): number {
    switch (type) {
        case TransactionType.BUY: return 0x00ff00;
        case TransactionType.SELL: return 0xff0000;
        case TransactionType.TRANSFER: return 0x0000ff;
        case TransactionType.MINT: return 0xffff00;
        default: return 0x808080;
    }
}

function buildTokenLinks(tokenAddress: string, marketcap?: string): string {
    const short = shortenAddress(tokenAddress);
    const mc = marketcap || "N/A";
    return [
        `🔗 [${short}](https://solscan.io/token/${tokenAddress})`,
        `MC: ${mc}`,
        `[DS](https://dexscreener.com/solana/${tokenAddress})`,
        `[Bullx](https://neo.bullx.io/terminal?chainId=1399811149&address=${tokenAddress})`,
        `[Banana](https://t.me/BananaGun_bot?start=snp_rickburpbot_${tokenAddress})`,
    ].join(" | ");
}

function buildFields(txInfo: TransactionInfo): { name: string; value: string; inline: boolean }[] {
    const fields: { name: string; value: string; inline: boolean }[] = [];

    switch (txInfo.type) {
        case TransactionType.BUY: {
            const desc = `Wallet: [${shortenAddress(txInfo.details.signer)}](https://solscan.io/account/${txInfo.details.signer}) swapped \`${txInfo.details.solAmount}\` SOL for \`${txInfo.details.amount}\` on \`${txInfo.details.platform}\``;
            fields.push({ name: "Description", value: desc, inline: false });
            fields.push({ name: "Links", value: buildTokenLinks(txInfo.details.mint!, txInfo.details.marketcap), inline: false });
            break;
        }
        case TransactionType.SELL: {
            const desc = `Wallet: [${shortenAddress(txInfo.details.signer)}](https://solscan.io/account/${txInfo.details.signer}) swapped \`${txInfo.details.amount}\` for \`${txInfo.details.solAmount}\` SOL on \`${txInfo.details.platform}\``;
            fields.push({ name: "Description", value: desc, inline: false });
            fields.push({ name: "Links", value: buildTokenLinks(txInfo.details.mint!, txInfo.details.marketcap), inline: false });
            break;
        }
        case TransactionType.TRANSFER: {
            const t = txInfo.details.transfer;
            const desc = `[${shortenAddress(t?.from)}](https://solscan.io/account/${t?.from}) transferred \`${t?.tokenAmount}\` of ${t?.token} to [${shortenAddress(t?.to)}](https://solscan.io/account/${t?.to})`;
            fields.push({ name: "Description", value: desc, inline: false });
            if (t?.token !== "SOL") {
                fields.push({ name: "Links", value: buildTokenLinks(t!.token), inline: false });
            }
            break;
        }
        case TransactionType.MINT: {
            fields.push({ name: "Token Minted", value: `\`${txInfo.details.mint}\``, inline: true });
            fields.push({ name: "Links", value: buildTokenLinks(txInfo.details.mint!), inline: false });
            break;
        }
    }

    return fields;
}

export async function sendTransactionToDiscord(txInfo: TransactionInfo, wallet: TrackedWallet): Promise<void> {
    if (!process.env.DISCORD_WEBHOOK) {
        logToFile("ERROR - Missing DISCORD_WEBHOOK env variable");
        return;
    }

    const payload = {
        username: "Tx Logger",
        avatar_url: "https://example.com/your-logo.png",
        embeds: [
            {
                title: `${getTransactionEmoji(txInfo.type)}${wallet.emoji} ${txInfo.type} ${txInfo.details.mintName || ""}`,
                description: `**${wallet.name}** [${shortenAddress(txInfo.signature)}](https://solscan.io/tx/${txInfo.signature})`,
                color: getTransactionColor(txInfo.type),
                fields: buildFields(txInfo),
                timestamp: new Date().toISOString(),
            },
        ],
    };

    try {
        const response = await fetch(process.env.DISCORD_WEBHOOK, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });

        if (!response.ok) {
            logToFile(`ERROR - Discord webhook returned ${response.status}`);
        }
    } catch (error) {
        logToFile(`ERROR - Failed to send Discord webhook: ${error}`);
    }
}
