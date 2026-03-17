# Solana Wallet Tracker

A Solana wallet tracker that monitors on-chain activity in real time and sends alerts to Discord. Add the wallets you want to track to `data/wallets.json` and the app will watch them for transactions — buys, sells, transfers, and token mints — across Pump.fun, Raydium, and Moonshot.

## How It Works

1. You add wallets to `data/wallets.json` with a name, Solana address, and emoji
2. The app subscribes to each wallet via WebSocket and listens for on-chain changes
3. When a transaction is detected, it identifies the type (BUY, SELL, TRANSFER, MINT) and the DEX platform used
4. A Discord embed is sent with transaction details, market cap, and links to Solscan, DexScreener, Bullx, and Banana Gun

## Features

- Monitor multiple Solana wallets simultaneously
- Detect transaction types: BUY, SELL, TRANSFER, MINT
- Identify DEX platforms: Pump.fun, Raydium, Moonshot
- Calculate market caps and token prices
- Send formatted Discord embeds with explorer and trading links
- Configurable filters for minimum transaction values and token exclusions

## Setup

### Prerequisites

- Node.js
- [Helius](https://www.helius.dev) API key
- [BloXroute](https://bloxroute.com) API access
- Discord webhook URL

### Installation

```bash
npm install
```

### Configuration

1. Copy `.env.example` to `.env` and fill in your keys:

```env
HELIUS_RPC_URL=https://mainnet.helius-rpc.com/?api-key=<your-key>
HELIUS_KEY=<your-key>
BLOXROUTE_AUTH=<your-base64-auth>
DISCORD_WEBHOOK=<your-webhook-url>
```

2. Copy `data/wallets.example.json` to `data/wallets.json` and add the wallets you want to track:

```json
[
    {
        "name": "wallet_name",
        "address": "solana_public_key",
        "emoji": "🐋",
        "tags": []
    }
]
```

### Running

```bash
npm start
```

## Project Structure

```
src/
├── index.ts         - Entry point, wallet subscriptions
├── types.ts         - All types, interfaces, enums
├── constants.ts     - Program IDs, thresholds, config values
├── transaction.ts   - Transaction detection, filtering, processing
├── helius.ts        - Helius API calls
├── price.ts         - BloXroute price fetching, market cap calculation
├── discord.ts       - Discord webhook notifications
├── logger.ts        - File and console logging
├── formatter.ts     - Address shortening, market cap formatting
└── wallets.ts       - Wallet file loading

data/
├── wallets.json          - Your tracked wallets (gitignored)
└── wallets.example.json  - Example wallet file
```
