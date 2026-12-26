import { Suspense } from "react";

export default function CelebrationLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<div className="p-10 text-center opacity-60">Loading celebration…</div>}>{children}</Suspense>;
}
