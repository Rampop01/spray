export const CONFIG = {
  network: process.env.NEXT_PUBLIC_NETWORK ?? "testnet",
  rpcUrl: process.env.NEXT_PUBLIC_RPC_URL!,
  passphrase: process.env.NEXT_PUBLIC_NETWORK_PASSPHRASE!,
  sprayId: process.env.NEXT_PUBLIC_SPRAY_ID!,
  usdcId: process.env.NEXT_PUBLIC_USDC_ID!,
  xlmId:
    process.env.NEXT_PUBLIC_XLM_ID ??
    "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
  walletWasmHash: process.env.NEXT_PUBLIC_WALLET_WASM_HASH!,
  simSource: process.env.NEXT_PUBLIC_SIM_SOURCE!,
};

/** USDC and XLM on Stellar both have 7 decimals. */
export const UNIT = 10_000_000n;

export type CurrencyCode = "USDC" | "XLM";

export type Currency = {
  code: CurrencyCode;
  id: string;
  label: string;
  /** Note denominations, smallest first. Index 0..3 picks the note colour. */
  notes: readonly number[];
  /** "How much are you bringing tonight?" presets. */
  bundles: readonly number[];
  /** What the testnet faucet hands out. */
  faucet: number;
};

export const CURRENCIES: Record<CurrencyCode, Currency> = {
  USDC: {
    code: "USDC",
    id: CONFIG.usdcId,
    label: "US dollars (USDC)",
    notes: [1, 5, 10, 20],
    bundles: [10, 20, 50, 100],
    faucet: 50,
  },
  XLM: {
    code: "XLM",
    id: CONFIG.xlmId,
    label: "Stellar lumens (XLM)",
    notes: [10, 50, 100, 200],
    bundles: [100, 250, 500, 1000],
    faucet: 500,
  },
};

/** Which currency a celebration uses, from its token contract. */
export function currencyOf(token?: string | null): Currency {
  return token === CONFIG.xlmId ? CURRENCIES.XLM : CURRENCIES.USDC;
}

/** Kept for the USDC-only call sites. */
export const NOTES = CURRENCIES.USDC.notes;

/** "$20" for USDC, "200 XLM" for lumens. Amounts are in 7-decimal units. */
export function money(
  units: bigint | number,
  cur: Currency | CurrencyCode = "USDC",
  digits = 0,
) {
  const c = typeof cur === "string" ? CURRENCIES[cur] : cur;
  if (c.code === "USDC") return usd(units, digits);
  const n = Number(units) / 1e7;
  const s = n.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits === 0 && n % 1 !== 0 ? 2 : digits,
  });
  return `${s} XLM`;
}

/** A note's face value as text: "$20" or "200 XLM". */
export function noteLabel(
  value: number,
  cur: Currency | CurrencyCode = "USDC",
) {
  const c = typeof cur === "string" ? CURRENCIES[cur] : cur;
  return c.code === "USDC" ? `$${value}` : `${value} XLM`;
}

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
  return String.fromCodePoint(
    ...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65),
  );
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
