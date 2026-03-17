export function formatMarketCap(value: number): string {
    if (value >= 1_000_000) {
        return (value / 1_000_000).toFixed(1) + "M";
    } else if (value >= 1_000) {
        return (value / 1_000).toFixed(1) + "K";
    }
    return value.toString();
}

export function shortenAddress(address: string | undefined): string | undefined {
    if (!address) return address;
    return address.slice(0, 4) + "..." + address.slice(-4);
}
