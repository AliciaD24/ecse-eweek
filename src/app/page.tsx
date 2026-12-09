import Link from "next/link";
import { DeliverablesTracker } from "@/components/DeliverablesTracker";
import { LiveBanner } from "@/components/LiveBanner";
import { Notice } from "@/components/Notice";
import { QuickInfoDrawer } from "@/components/QuickInfoDrawer";
import { getDeliverables, getSchedule, requestNow } from "@/lib/data";

export const dynamic = "force-dynamic";

const QUICK_LINKS = [
  { href: "/schedule", title: "Schedule", sub: "All events & sign-ups", icon: "▦" },
  { href: "/scunts", title: "Scunts", sub: "Prompts & submit proof", icon: "✦" },
  { href: "/gallery", title: "Photo Dump", sub: "Share & download pics", icon: "◉" },
  { href: "/points", title: "Points", sub: "Live ECSE total", icon: "▲" },
];

export default async function HomePage() {
  const [schedule, deliverables] = await Promise.all([getSchedule(), getDeliverables()]);
  const now = requestNow();
  const error = schedule.error ?? deliverables.error;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
          ECSE <span className="text-accent">E-Week</span>
        </h1>
        <p className="text-muted">Everything for the week in one place. Go ECSE.</p>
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
            <span className="text-2xl text-accent" aria-hidden>
              {l.icon}
            </span>
            <span className="font-bold">{l.title}</span>
            <span className="text-xs text-muted">{l.sub}</span>
          </Link>
        ))}
        <QuickInfoDrawer />
      </section>

      <DeliverablesTracker deliverables={deliverables.data} now={now} />
    </div>
  );
}
