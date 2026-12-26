"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getEvent, watchSprays, type Spray, type SprayEvent } from "@/lib/chain";

export type Leader = { guest: string; name: string; origin: string; total: bigint };

/**
 * Everything the pages show about one celebration, read from the chain: the
 * event record and the live stream of Sprayed events. `onNew` fires only for
 * sprays that arrive after the first load, so the screen rains only new money.
 */
export function useCelebration(id: number, onNew?: (s: Spray[]) => void) {
  const [event, setEvent] = useState<SprayEvent | null | undefined>(undefined);
  const [sprays, setSprays] = useState<Spray[]>([]);
  const seen = useRef(new Set<string>());
  const primed = useRef(false);
  const onNewRef = useRef(onNew);
  onNewRef.current = onNew;

  useEffect(() => {
    let live = true;
    const load = () => getEvent(id).then((e) => live && setEvent(e));
    load();
    const t = setInterval(load, 15_000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [id]);

  const createdAt = event?.created_at;
  useEffect(() => {
    if (createdAt === undefined) return;
    const stop = watchSprays(id, createdAt, (batch) => {
      const fresh = batch.filter((s) => !seen.current.has(s.key));
      fresh.forEach((s) => seen.current.add(s.key));
      if (!fresh.length) return;
      setSprays((prev) => [...prev, ...fresh]);
      if (primed.current) onNewRef.current?.(fresh);
    });
    // Anything that arrives after the catch-up window counts as new.
    const p = setTimeout(() => (primed.current = true), 6000);
    return () => {
      clearTimeout(p);
      stop();
    };
  }, [id, createdAt]);

  const stats = useMemo(() => {
    const by = new Map<string, Leader>();
    let total = 0n;
    let notes = 0;
    const countries = new Set<string>();
    for (const s of sprays) {
      total += s.amount;
      notes += s.count;
      if (s.origin) countries.add(s.origin);
      const l = by.get(s.guest) ?? { guest: s.guest, name: s.name, origin: s.origin, total: 0n };
      l.total += s.amount;
      l.name = s.name;
      l.origin = s.origin;
      by.set(s.guest, l);
    }
    const leaders = [...by.values()].sort((a, b) => (b.total > a.total ? 1 : b.total < a.total ? -1 : 0));
    // The contract total is authoritative; the event feed only covers RPC retention.
    const chainTotal = event?.total ?? 0n;
    return {
      total: chainTotal > total ? chainTotal : total,
      notes: Math.max(notes, Number(event?.notes ?? 0)),
      sprayers: Math.max(leaders.length, event?.sprayers ?? 0),
      leaders,
      countries: [...countries],
      recent: [...sprays].reverse().slice(0, 40),
    };
  }, [sprays, event]);

  return { event, sprays, ...stats };
}
