import Link from "next/link";
import { Note } from "@/components/Note";

const STEPS = [
  ["Open a celebration", "The celebrant opens a celebration and gets a QR code and a link. Takes a minute."],
  ["Guests tap to spray", "In the hall or abroad on the livestream. Face ID, pick a note, tap. No app, no seed phrase, no fees."],
  ["It rains on the big screen", "Every note lands on Stellar in seconds and rains on the projector with the sprayer's name and flag."],
  ["The celebrant gets dollars", "Straight into their own wallet as USDC, ready to hold or cash out."],
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-5xl px-5 pb-16">
      <nav className="flex items-center justify-between py-5">
        <span className="font-display text-2xl font-extrabold">
          spray<span className="text-gold">.</span>
        </span>
        <Link href="/new" className="btn btn-ghost py-2 text-sm">
          Open a celebration
        </Link>
      </nav>

      <section className="grid items-center gap-10 py-10 md:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="text-sm uppercase tracking-[0.3em] text-gold/80">Owambe, everywhere</p>
          <h1 className="mt-3 font-display text-5xl font-extrabold leading-[1.02] md:text-7xl">
            Spray money at the party. <span className="text-gold">From anywhere.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg opacity-80">
            Spraying naira notes can get you arrested, and your family in London can&apos;t spray through a livestream.
            Spray fixes both: guests tap their phone, notes rain on the big screen, and the celebrant receives dollars
            instantly.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/new" className="btn btn-gold">
              Open a celebration
            </Link>
            <Link href="/e/1/screen" className="btn btn-ghost">
              See a live screen
            </Link>
          </div>
        </div>
        <div className="relative h-80">
          <Note value={20} width={300} className="absolute left-4 top-0 rotate-[-12deg] drop-shadow-2xl" />
          <Note value={5} width={260} className="absolute right-0 top-24 rotate-[9deg] drop-shadow-2xl" />
          <Note value={10} width={240} className="absolute bottom-0 left-12 rotate-[4deg] drop-shadow-2xl" />
          <Note value={1} width={180} className="absolute bottom-10 right-10 rotate-[-20deg] drop-shadow-2xl" />
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-4">
        {STEPS.map(([t, d], i) => (
          <div key={t} className="card p-5">
            <p className="font-display text-3xl font-extrabold text-gold">{i + 1}</p>
            <h3 className="mt-2 font-display text-lg font-bold">{t}</h3>
            <p className="mt-1 text-sm opacity-70">{d}</p>
          </div>
        ))}
      </section>

      <section className="card mt-10 grid gap-6 p-6 md:grid-cols-3">
        <div>
          <h3 className="font-display text-lg font-bold">Why Stellar</h3>
          <p className="mt-1 text-sm opacity-70">
            Spraying is dozens of small payments a minute. Stellar settles each in about five seconds for a tiny
            fraction of a cent, and Spray pays that fee for guests.
          </p>
        </div>
        <div>
          <h3 className="font-display text-lg font-bold">One Face ID, then spray freely</h3>
          <p className="mt-1 text-sm opacity-70">
            Your passkey approves a short-lived spraying key that can only touch the Spray contract and USDC. Taps go
            out with no prompts until it expires.
          </p>
        </div>
        <div>
          <h3 className="font-display text-lg font-bold">Nobody holds your money</h3>
          <p className="mt-1 text-sm opacity-70">
            Each spray moves USDC from the guest&apos;s wallet to the celebrant&apos;s in the same transaction. The
            contract only keeps score.
          </p>
        </div>
      </section>
    </main>
  );
}
