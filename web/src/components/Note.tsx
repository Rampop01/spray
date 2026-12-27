import { CURRENCIES, type CurrencyCode } from "@/lib/config";

/**
 * Spray's own note design. Deliberately not a copy of any real banknote:
 * a gele-pattern ticket with the value, in one colour per denomination.
 */
const STYLES: Record<number, { a: string; b: string; ink: string }> = {
  1: { a: "#3ddc97", b: "#119169", ink: "#06281d" },
  5: { a: "#b88cff", b: "#6a35c9", ink: "#1b0c38" },
  10: { a: "#ff9a5b", b: "#d4492a", ink: "#3a1207" },
  20: { a: "#ffe07a", b: "#d99a1e", ink: "#3a2604" },
};

export function Note({
  value,
  width = 180,
  className = "",
  currency = "USDC",
}: {
  value: number;
  width?: number;
  className?: string;
  currency?: CurrencyCode;
}) {
  // Colour by tier, so 200 XLM gets the same gold as $20.
  const tier = Math.max(0, CURRENCIES[currency].notes.indexOf(value));
  const s = STYLES[[1, 5, 10, 20][tier]] ?? STYLES[1];
  const xlm = currency === "XLM";
  const id = `n${currency}${value}`;
  return (
    <svg
      viewBox="0 0 200 100"
      width={width}
      height={width / 2}
      className={className}
      role="img"
      aria-label={xlm ? `${value} XLM spray note` : `$${value} spray note`}
    >
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={s.a} />
          <stop offset="1" stopColor={s.b} />
        </linearGradient>
        <pattern
          id={`${id}p`}
          width="10"
          height="10"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="10" height="10" fill="transparent" />
          <rect width="2" height="10" fill="rgba(255,255,255,0.18)" />
        </pattern>
      </defs>
      <rect x="1" y="1" width="198" height="98" rx="10" fill={`url(#${id}g)`} />
      <rect x="1" y="1" width="198" height="98" rx="10" fill={`url(#${id}p)`} />
      <rect
        x="8"
        y="8"
        width="184"
        height="84"
        rx="7"
        fill="none"
        stroke={s.ink}
        strokeOpacity="0.35"
        strokeWidth="1.5"
        strokeDasharray="4 3"
      />
      <circle cx="150" cy="50" r="30" fill="rgba(255,255,255,0.22)" />
      {xlm ? (
        <>
          <text
            x="150"
            y={value >= 100 ? 55 : 57}
            textAnchor="middle"
            fontSize={value >= 100 ? 25 : 30}
            fontWeight="800"
            fill={s.ink}
            fontFamily="system-ui"
          >
            {value}
          </text>
          <text
            x="150"
            y="71"
            textAnchor="middle"
            fontSize="10"
            fontWeight="800"
            letterSpacing="2"
            fill={s.ink}
            fontFamily="system-ui"
          >
            XLM
          </text>
        </>
      ) : (
        <text
          x="150"
          y="61"
          textAnchor="middle"
          fontSize="32"
          fontWeight="800"
          fill={s.ink}
          fontFamily="system-ui"
        >
          ${value}
        </text>
      )}
      <text
        x="20"
        y="34"
        fontSize="15"
        fontWeight="800"
        letterSpacing="3"
        fill={s.ink}
        fontFamily="system-ui"
      >
        SPRAY
      </text>
      <text
        x="20"
        y="52"
        fontSize="8"
        fontWeight="600"
        letterSpacing="1"
        fill={s.ink}
        fillOpacity="0.7"
        fontFamily="system-ui"
      >
        CELEBRATION NOTE
      </text>
      <text
        x="20"
        y="82"
        fontSize="9"
        fontWeight="700"
        fill={s.ink}
        fillOpacity="0.75"
        fontFamily="system-ui"
      >
        ON STELLAR · {currency}
      </text>
    </svg>
  );
}
