"use client";

import { useCallback, useEffect, useState } from "react";
import { getBalance } from "@/lib/chain";
import { CONFIG } from "@/lib/config";
import { loadSaved, type Saved } from "@/lib/wallet";

/** The saved passkey wallet and its balance of `tokenId` (USDC by default). */
export function useWallet(tokenId: string = CONFIG.usdcId) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [ready, setReady] = useState(false);
  const [balance, setBalance] = useState<bigint | null>(null);

  useEffect(() => {
    const sync = () => setSaved(loadSaved());
    sync();
    setReady(true);
    window.addEventListener("spray:wallet", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("spray:wallet", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!saved?.contractId) return setBalance(null);
    try {
      setBalance(await getBalance(saved.contractId, tokenId));
    } catch {}
  }, [saved?.contractId, tokenId]);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 8000);
    return () => clearInterval(t);
  }, [refresh]);

  return { saved, ready, balance, setBalance, refresh };
}
