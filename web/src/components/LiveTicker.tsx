"use client";

import { useCelebration } from "@/hooks/useCelebration";
import { CONFIG, currencyOf, flag, money } from "@/lib/config";
import { Marquee } from "./Vibe";

/** Real sprays from the demo celebration, straight from Stellar. Hidden if there are none. */
export function LiveTicker({ eventId }: { eventId: number }) {
  const { event, recent, total } = useCelebration(eventId);
  if (!event || recent.length < 3) return null;
  return (
    <div className="border-y border-cream/10 bg-black/25 py-3">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-5">
        <span className="shrink-0 rounded-full bg-leaf/15 px-3 py-1 text-xs font-bold tracking-wider text-leaf">
          ● LIVE · {CONFIG.network.toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <Marquee speed={Math.max(25, recent.length * 4)}>
            <span className="whitespace-nowrap text-sm opacity-70">
              <b className="text-cream">{event.title}</b> ·{" "}
              {money(total, currencyOf(event.token))} sprayed
            </span>
            {recent.slice(0, 16).map((s) => (
              <span key={s.key} className="whitespace-nowrap text-sm">
                {flag(s.origin)} <b>{s.name}</b>{" "}
                <span className="opacity-60">sprayed</span>{" "}
                <b className="text-gold">
                  {money(s.amount, currencyOf(event?.token))}
                </b>
              </span>
            ))}
          </Marquee>
        </div>
      </div>
    </div>
  );
}
