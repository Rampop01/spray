export const CONFIG = {
  network: process.env.NEXT_PUBLIC_NETWORK ?? "testnet",
  rpcUrl: process.env.NEXT_PUBLIC_RPC_URL!,
  passphrase: process.env.NEXT_PUBLIC_NETWORK_PASSPHRASE!,
  sprayId: process.env.NEXT_PUBLIC_SPRAY_ID!,
  usdcId: process.env.NEXT_PUBLIC_USDC_ID!,
  walletWasmHash: process.env.NEXT_PUBLIC_WALLET_WASM_HASH!,
  simSource: process.env.NEXT_PUBLIC_SIM_SOURCE!,
};

/** USDC on Stellar has 7 decimals. */
export const UNIT = 10_000_000n;

export const NOTES = [1, 5, 10, 20] as const;

export function explorerTx(hash: string) {
  return `https://stellar.expert/explorer/${CONFIG.network}/tx/${hash}`;
}

export function explorerContract(id: string) {
  return `https://stellar.expert/explorer/${CONFIG.network}/contract/${id}`;
}

export function usd(stroops: bigint | number, digits = 0) {
  const n = Number(stroops) / 1e7;
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits === 0 && n % 1 !== 0 ? 2 : digits,
  });
}

export function flag(cc: string) {
  if (!/^[A-Z]{2}$/.test(cc)) return "🌍";
  return String.fromCodePoint(...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export const COUNTRIES: [string, string][] = [
  ["NG", "Nigeria"],
  ["GB", "United Kingdom"],
  ["US", "United States"],
  ["CA", "Canada"],
  ["IE", "Ireland"],
  ["DE", "Germany"],
  ["GH", "Ghana"],
  ["ZA", "South Africa"],
  ["KE", "Kenya"],
  ["AE", "UAE"],
  ["FR", "France"],
  ["NL", "Netherlands"],
  ["IT", "Italy"],
  ["AU", "Australia"],
  ["BR", "Brazil"],
  ["CN", "China"],
  ["IN", "India"],
];

const TZ_TO_CC: Record<string, string> = {
  "Africa/Lagos": "NG",
  "Europe/London": "GB",
  "Europe/Dublin": "IE",
  "Europe/Berlin": "DE",
  "Europe/Paris": "FR",
  "Europe/Amsterdam": "NL",
  "Europe/Rome": "IT",
  "Africa/Accra": "GH",
  "Africa/Johannesburg": "ZA",
  "Africa/Nairobi": "KE",
  "Asia/Dubai": "AE",
  "America/Toronto": "CA",
  "America/Vancouver": "CA",
  "Australia/Sydney": "AU",
  "America/Sao_Paulo": "BR",
  "Asia/Shanghai": "CN",
  "Asia/Kolkata": "IN",
};

export function guessCountry(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (TZ_TO_CC[tz]) return TZ_TO_CC[tz];
    if (tz.startsWith("America/")) return "US";
  } catch {}
  return "NG";
}
