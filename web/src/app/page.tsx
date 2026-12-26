import Link from "next/link";
import { LiveTicker } from "@/components/LiveTicker";
import { Note } from "@/components/Note";
import { Ankara, NoteRain } from "@/components/Vibe";

const DEMO = Number(process.env.NEXT_PUBLIC_DEMO_EVENT ?? 0);

export default function Home() {
  return (
    <main className="w-full overflow-x-hidden">
      <Ankara height={16} />

      {/* ---------------- Hero ---------------- */}
      <section className="relative isolate min-h-[92vh] overflow-hidden">
        <NoteRain count={22} opacity={0.32} />
        <div className="absolute inset-0 -z-0 bg-[radial-gradient(ellipse_at_30%_40%,rgba(26,11,46,0.2),rgba(26,11,46,0.85)_70%)]" />

        <nav className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <span className="font-display text-3xl font-extrabold tracking-tight">
            spray<span className="text-gold">.</span>
          </span>
          <div className="flex items-center gap-6 text-sm">
            <a
              href="#how"
              className="hidden opacity-80 hover:opacity-100 sm:block"
            >
              How it works
            </a>
            <a
              href="#stellar"
              className="hidden opacity-80 hover:opacity-100 sm:block"
            >
              Why Stellar
            </a>
            <Link href="/new" className="btn btn-gold py-2.5 text-sm">
              Host a party
            </Link>
          </div>
        </nav>

        <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-8 lg:grid-cols-[1.15fr_0.85fr] lg:pt-14">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/10 px-4 py-1.5 text-sm font-semibold text-gold">
              🎉 Owambe, everywhere · Lagos → London → Houston
            </p>
            <h1 className="mt-6 font-display text-[3.4rem] font-extrabold leading-[0.95] tracking-tight sm:text-7xl lg:text-[5.6rem]">
              Make it <span className="serif-i text-shine pr-2">rain</span>
              <br />
              at the owambe.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-cream/80 sm:text-xl">
              Tap your phone, and notes rain on the big screen with your name
              and flag. The celebrant gets dollars instantly. Family abroad can
              spray through the livestream too. No app. No seed phrase. No fees.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link href="/new" className="btn btn-gold px-7 py-4 text-lg">
                Host a celebration
              </Link>
              {DEMO > 0 && (
                <Link
                  href={`/e/${DEMO}/screen`}
                  className="btn btn-ghost px-6 py-4 text-lg backdrop-blur"
                >
                  Watch a live party ↗
                </Link>
              )}
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-cream/60">
              <span>✦ Face ID, done</span>
              <span>✦ Settles in ~5 seconds</span>
              <span>✦ Guests pay $0 in fees</span>
            </div>
          </div>

          <HeroDevices />
        </div>
      </section>

      {DEMO > 0 && <LiveTicker eventId={DEMO} />}

      {/* ---------------- Why ---------------- */}
      <section className="mx-auto max-w-6xl px-5 py-24">
        <p className="text-sm font-bold uppercase tracking-[0.3em] text-coral">
          The wahala
        </p>
        <h2 className="mt-3 max-w-3xl font-display text-4xl font-extrabold leading-tight sm:text-5xl">
          Spraying is how we celebrate.{" "}
          <span className="serif-i text-gold">It got complicated.</span>
        </h2>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          <Problem
            emoji="🚔"
            title="Spraying naira is an offence"
            body="Under the CBN Act, spraying or stepping on naira notes at a party can mean a fine or up to six months in jail. In 2024, people went to prison for it."
          />
          <Problem
            emoji="✈️"
            title="Half the family is abroad"
            body="Uncle in Houston, cousins in London. They watch the wedding on a livestream and can't spray a single note."
          />
          <Problem
            emoji="🧺"
            title="Cash goes missing"
            body="Notes on the floor, money pickers, counting bags at 2am. Nobody knows who gave what, and some of it never reaches the couple."
          />
        </div>
      </section>

      {/* ---------------- How ---------------- */}
      <section
        id="how"
        className="relative overflow-hidden border-y border-cream/10 bg-plum/60 py-24 gele"
      >
        <div className="mx-auto max-w-6xl px-5">
          <p className="text-sm font-bold uppercase tracking-[0.3em] text-leaf">
            How it works
          </p>
          <h2 className="mt-3 font-display text-4xl font-extrabold sm:text-5xl">
            From <span className="serif-i text-gold">scan</span> to “e don rain”
            in three taps.
          </h2>
          <div className="mt-14 grid gap-6 md:grid-cols-3">
            <Step
              n="1"
              title="Open the party"
              body="The celebrant opens a celebration in a minute. Put the QR on the projector, drop the link in the family WhatsApp, add the livestream."
            >
              <div className="mx-auto grid h-28 w-28 place-items-center rounded-2xl bg-cream p-3">
                <div className="grid h-full w-full grid-cols-5 gap-1">
                  {Array.from({ length: 25 }, (_, i) => (
                    <div
                      key={i}
                      className={`rounded-[2px] ${[0, 1, 3, 5, 6, 8, 12, 14, 16, 18, 19, 20, 21, 23, 24].includes(i) ? "bg-ink" : ""}`}
                    />
                  ))}
                </div>
              </div>
            </Step>
            <Step
              n="2"
              title="Bring your bundle"
              body="Guests scan, Face ID, and pick how much they're bringing tonight: $20, $50, $100. Then tap or swipe up to spray. Every tap flies."
            >
              <div className="relative mx-auto h-28 w-44">
                <Note
                  value={5}
                  width={150}
                  className="absolute left-2 top-6 rotate-[-8deg] drop-shadow-xl"
                />
                <Note
                  value={20}
                  width={150}
                  className="wobble absolute left-6 top-0 drop-shadow-2xl"
                />
              </div>
            </Step>
            <Step
              n="3"
              title="It rains on the screen"
              body="Each note lands on Stellar in seconds and rains on the big screen with the sprayer's name and flag. The couple gets USDC straight to their wallet."
            >
              <div className="mx-auto w-52 rounded-xl border border-cream/15 bg-ink/80 p-3 text-left">
                <p className="text-[10px] uppercase tracking-widest text-gold/70">
                  Sprayed so far
                </p>
                <p className="font-display text-3xl font-extrabold text-gold">
                  $2,480
                </p>
                <p className="mt-1 text-xs">
                  🇬🇧 <b>Aunty Bisi</b> sprayed <b className="text-gold">$20</b>
                </p>
                <p className="text-xs">
                  🇺🇸 <b>Uncle Femi</b> sprayed <b className="text-gold">$50</b>
                </p>
              </div>
            </Step>
          </div>
          <p className="mt-6 text-center text-xs text-cream/40">
            Illustrations. The live numbers are on the big screen.
          </p>
        </div>
      </section>

      {/* ---------------- Bundle / safety ---------------- */}
      <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 py-24 lg:grid-cols-2">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.3em] text-gold">
            Your bundle, your rules
          </p>
          <h2 className="mt-3 font-display text-4xl font-extrabold leading-tight sm:text-5xl">
            Like the wad of notes in your pocket.{" "}
            <span className="serif-i text-gold">But safer.</span>
          </h2>
          <p className="mt-5 text-lg text-cream/75">
            One Face ID sets tonight&apos;s bundle. After that you spray freely,
            with no pop-ups. Spray can never take more than your bundle, it only
            pays this one celebrant, and it expires when the party ends. If
            someone grabbed your phone, the worst they could do is spray your
            bundle at the couple. Na still blessing.
          </p>
          <ul className="mt-6 space-y-3 text-cream/80">
            <li>
              ✦ Your wallet is a passkey on your phone. Nobody else holds your
              money.
            </li>
            <li>
              ✦ Every note is a public Stellar transaction. The couple can see
              exactly who sprayed what.
            </li>
            <li>
              ✦ Celebrants cash out to any exchange and hold dollars or convert
              to naira.
            </li>
          </ul>
        </div>
        <div className="card relative overflow-hidden p-8">
          <p className="text-sm uppercase tracking-[0.25em] text-cream/60">
            Tonight&apos;s bundle
          </p>
          <p className="mt-2 font-display text-6xl font-extrabold">
            $50<span className="text-2xl text-cream/50"> / 12h</span>
          </p>
          <div className="mt-6 h-4 overflow-hidden rounded-full bg-cream/10">
            <div className="h-full w-[62%] rounded-full bg-gradient-to-r from-leaf via-gold to-coral" />
          </div>
          <div className="mt-2 flex justify-between text-sm text-cream/60">
            <span>$31 sprayed</span>
            <span>$19 left</span>
          </div>
          <div className="mt-8 grid grid-cols-4 gap-2">
            {[1, 5, 10, 20].map((v) => (
              <Note key={v} value={v} width={110} />
            ))}
          </div>
          <p className="mt-6 text-xs text-cream/40">Illustration.</p>
        </div>
      </section>

      {/* ---------------- Stellar ---------------- */}
      <section
        id="stellar"
        className="border-y border-cream/10 bg-black/25 py-20"
      >
        <div className="mx-auto max-w-6xl px-5">
          <p className="text-sm font-bold uppercase tracking-[0.3em] text-leaf">
            Why Stellar
          </p>
          <h2 className="mt-3 max-w-3xl font-display text-4xl font-extrabold sm:text-5xl">
            Spraying is a hundred tiny payments a minute. Only one network makes
            that feel like cash.
          </h2>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              big="~5s"
              label="Each note settles on Stellar, fast enough for the dance floor."
            />
            <Stat
              big="$0"
              label="Guests never see a fee. Spray sponsors the network cost."
            />
            <Stat
              big="1×"
              label="Face ID per party. Passkey smart wallets, no seed phrase."
            />
            <Stat
              big="0"
              label="Custody. Money moves guest → celebrant in one transaction."
            />
          </div>
        </div>
      </section>

      {/* ---------------- CTA ---------------- */}
      <section className="relative isolate overflow-hidden py-28 text-center">
        <NoteRain count={14} opacity={0.25} />
        <div className="relative z-10 mx-auto max-w-3xl px-5">
          <h2 className="font-display text-5xl font-extrabold leading-tight sm:text-7xl">
            Wedding? Birthday?{" "}
            <span className="serif-i text-shine">Naming?</span>
          </h2>
          <p className="mt-5 text-xl text-cream/75">
            Open your celebration and let the whole world spray.
          </p>
          <Link href="/new" className="btn btn-gold mt-10 px-9 py-5 text-xl">
            Host a celebration 🎉
          </Link>
        </div>
      </section>

      <Ankara height={16} />
      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-cream/50">
        <span className="font-display text-lg font-extrabold text-cream">
          spray<span className="text-gold">.</span>
        </span>
        <span>Built on Stellar · USDC · passkeys</span>
      </footer>
    </main>
  );
}

function HeroDevices() {
  return (
    <div className="relative mx-auto h-[540px] w-full max-w-[460px]">
      {/* Big screen behind */}
      <div className="absolute right-0 top-6 w-[330px] rotate-[4deg] rounded-2xl border border-cream/15 bg-ink/90 p-4 shadow-2xl">
        <p className="text-[10px] uppercase tracking-[0.3em] text-gold/80">
          Wedding
        </p>
        <p className="font-display text-xl font-extrabold leading-tight">
          Tolu &amp; Dayo
        </p>
        <p className="mt-6 text-[10px] uppercase tracking-[0.25em] text-cream/50">
          Sprayed so far
        </p>
        <p className="font-display text-5xl font-extrabold text-gold">$2,480</p>
        <div className="mt-3 space-y-1.5 text-xs">
          <p className="w-fit rounded-lg bg-cream/10 px-2 py-1">
            🇬🇧 <b>Aunty Bisi</b> sprayed <b className="text-gold">$20</b>
          </p>
          <p className="w-fit rounded-lg bg-cream/10 px-2 py-1">
            🇳🇬 <b>Chioma</b> sprayed <b className="text-gold">$5</b>
          </p>
        </div>
        <Note
          value={10}
          width={100}
          className="absolute -right-6 top-24 rotate-[25deg] drop-shadow-xl"
        />
      </div>

      {/* Phone in front */}
      <div className="absolute bottom-0 left-0 w-[245px] -rotate-[5deg] rounded-[2.4rem] border-[6px] border-[#0d0619] bg-ink p-3 shadow-[0_40px_80px_-20px_rgba(0,0,0,0.8)]">
        <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-cream/20" />
        <Ankara height={8} className="rounded" />
        <p className="mt-3 text-[9px] uppercase tracking-[0.25em] text-gold/80">
          Wedding · live
        </p>
        <p className="font-display text-base font-extrabold">Tolu &amp; Dayo</p>
        <div className="mt-2 flex justify-between text-[10px]">
          <span>🇺🇸 Uncle Femi</span>
          <span>
            Bundle <b className="text-gold">$38</b>
          </span>
        </div>
        <div className="gele mt-2 grid h-40 place-items-center rounded-2xl border border-cream/10 bg-cream/5">
          <Note value={20} width={180} className="wobble drop-shadow-2xl" />
        </div>
        <p className="mt-2 text-center text-[9px] uppercase tracking-[0.25em] text-cream/50">
          Swipe up to spray
        </p>
        <div className="mt-2 grid grid-cols-4 gap-1">
          {[1, 5, 10, 20].map((v) => (
            <div
              key={v}
              className={
                v === 20 ? "rounded-md ring-1 ring-gold" : "opacity-60"
              }
            >
              <Note value={v} width={50} />
            </div>
          ))}
        </div>
      </div>

      {/* Notes flying off the phone */}
      <Note
        value={20}
        width={120}
        className="absolute -left-4 top-44 -rotate-12 opacity-95 drop-shadow-xl"
      />
      <Note
        value={5}
        width={90}
        className="absolute left-10 top-6 rotate-12 opacity-75 drop-shadow-xl"
      />
    </div>
  );
}

function Problem({
  emoji,
  title,
  body,
}: {
  emoji: string;
  title: string;
  body: string;
}) {
  return (
    <div className="card p-7">
      <div className="text-4xl">{emoji}</div>
      <h3 className="mt-4 font-display text-2xl font-bold">{title}</h3>
      <p className="mt-2 leading-relaxed text-cream/70">{body}</p>
    </div>
  );
}

function Step({
  n,
  title,
  body,
  children,
}: {
  n: string;
  title: string;
  body: string;
  children: React.ReactNode;
}) {
  return (
    <div className="card flex flex-col p-7">
      <div className="grid h-36 place-items-center">{children}</div>
      <p className="serif-i mt-4 text-5xl text-gold">{n}</p>
      <h3 className="mt-1 font-display text-2xl font-bold">{title}</h3>
      <p className="mt-2 leading-relaxed text-cream/70">{body}</p>
    </div>
  );
}

function Stat({ big, label }: { big: string; label: string }) {
  return (
    <div className="card p-6">
      <p className="font-display text-5xl font-extrabold text-gold">{big}</p>
      <p className="mt-2 text-cream/70">{label}</p>
    </div>
  );
}
