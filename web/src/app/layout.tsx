import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Fraunces, Inter } from "next/font/google";
import "./globals.css";

const display = Bricolage_Grotesque({ variable: "--font-bric", subsets: ["latin"] });
const sans = Inter({ variable: "--font-sans-i", subsets: ["latin"] });
const serif = Fraunces({ variable: "--font-serif", subsets: ["latin"], style: ["italic", "normal"] });

export const metadata: Metadata = {
  title: "Spray: spray money at the party, from anywhere",
  description:
    "Digital money spraying for weddings, birthdays and every owambe. Guests in the hall or abroad on the livestream spray dollars onto the big screen. Built on Stellar.",
  openGraph: {
    title: "Spray: spray money at the party, from anywhere",
    description: "Tap to spray. Notes rain on the big screen. The celebrant gets dollars instantly.",
  },
};

export const viewport: Viewport = { themeColor: "#1a0b2e" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${serif.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
