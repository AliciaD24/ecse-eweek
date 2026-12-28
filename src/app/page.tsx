import Link from "next/link";
import { DeliverablesTracker } from "@/components/DeliverablesTracker";
import { HeroScene } from "@/components/HeroScene";
import { LiveBanner } from "@/components/LiveBanner";
import { Notice } from "@/components/Notice";
import { QuickInfoDrawer } from "@/components/QuickInfoDrawer";
import { getDeliverables, getSchedule, requestNow } from "@/lib/data";

export const dynamic = "force-dynamic";

const QUICK_LINKS = [
  { href: "/schedule", title: "Schedule", sub: "All events & sign-ups" },
  { href: "/scunts", title: "Scunts", sub: "Prompts & submit proof" },
  { href: "/gallery", title: "Photo Dump", sub: "Share & download pics" },
  { href: "/points", title: "Points", sub: "Live ECSE total" },
];

export default async function HomePage() {
  const [schedule, deliverables] = await Promise.all([getSchedule(), getDeliverables()]);
  const now = requestNow();
  const error = schedule.error ?? deliverables.error;

  return (
    <div className="space-y-6">
      <div className="card relative overflow-hidden px-5 py-8 sm:px-8 sm:py-10">
        <HeroScene className="absolute inset-y-0 right-0 w-1/2" />
        <div className="relative max-w-[60%]">
          <h1 className="text-3xl font-bold leading-tight sm:text-5xl"><span className="text-accent">ECSE</span>{" "}
            <span className="whitespace-nowrap">E-Week 2027</span>
          </h1>
          <p className="mt-2 text-muted">Schedule, sign-ups, scunts, photos and points.</p>
        </div>
      </div>

      {error && <Notice tone="error">Couldn&apos;t load live data: {error}</Notice>}

      <LiveBanner
        events={schedule.data.events}
        categories={schedule.data.categories}
        counts={schedule.data.counts}
        serverNow={now}
      />

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {QUICK_LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="card flex flex-col gap-1 p-4 hover:border-accent">
            <span className="font-display text-lg font-semibold">{l.title}</span>
            <span className="text-sm text-muted">{l.sub}</span>
          </Link>
        ))}
        <QuickInfoDrawer />
      </section>

      <DeliverablesTracker deliverables={deliverables.data} now={now} />
    </div>
  );
}
