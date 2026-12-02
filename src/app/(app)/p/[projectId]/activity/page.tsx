import { requireMember } from "@/lib/auth";
import { TIME_ZONE } from "@/lib/format";
import { getActivity, getMembers, memberNameMap } from "@/lib/queries";
import type { Activity } from "@/lib/types";
import { ActivityFeed } from "@/components/activity-feed";
import { Card, Empty, PageHeader } from "@/components/ui";

export const metadata = { title: "Activity" };

const dayFmt = new Intl.DateTimeFormat("en-PH", { timeZone: TIME_ZONE, weekday: "long", month: "long", day: "numeric", year: "numeric" });

export default async function ActivityPage() {
  await requireMember();
  const [entries, members] = await Promise.all([getActivity({ limit: 300 }), getMembers()]);
  const names = memberNameMap(members);

  const days: { label: string; entries: Activity[] }[] = [];
  for (const e of entries) {
    const label = dayFmt.format(new Date(e.createdAt));
    const last = days[days.length - 1];
    if (last?.label === label) last.entries.push(e);
    else days.push({ label, entries: [e] });
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Activity" subtitle="Every change anyone made, newest first (last 300)." />
      {days.length ? (
        <div className="space-y-5">
          {days.map((d) => (
            <Card key={d.label} title={d.label}>
              <ActivityFeed entries={d.entries} names={names} />
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <Empty>Nothing has happened yet.</Empty>
        </Card>
      )}
    </div>
  );
}
