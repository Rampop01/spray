/** Turn a YouTube watch/live/share link into an embeddable URL. */
export function embedUrl(url: string): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    let id = "";
    if (u.hostname.includes("youtu.be")) id = u.pathname.slice(1);
    else if (u.hostname.includes("youtube.com")) {
      if (
        u.pathname.startsWith("/live/") ||
        u.pathname.startsWith("/embed/") ||
        u.pathname.startsWith("/shorts/")
      )
        id = u.pathname.split("/")[2];
      else id = u.searchParams.get("v") ?? "";
    }
    if (id)
      return `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&playsinline=1`;
  } catch {}
  return null;
}

let ctx: AudioContext | null = null;

/** A short paper "swish", synthesised so there is no audio file to load. */
export function swish() {
  try {
    ctx ??= new AudioContext();
    const len = 0.18;
    const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++)
      d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 2400;
    bp.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.value = 0.35;
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start();
  } catch {}
  if (typeof navigator !== "undefined" && "vibrate" in navigator)
    navigator.vibrate?.(12);
}
