import Link from "next/link";
import { formatDateTime, timeAgo } from "@/lib/format";
import type { Activity } from "@/lib/types";
import { Avatar, Empty } from "./ui";

export function ActivityFeed({
  entries,
  names,
  projectId,
  linkItems = true,
  empty = "Nothing has happened yet.",
}: {
  entries: Activity[];
  names: Map<number, string>;
  projectId: number;
  linkItems?: boolean;
  empty?: string;
}) {
  if (!entries.length) return <Empty>{empty}</Empty>;
  const now = Date.now();
  return (
    <ul className="divide-y divide-border">
      {entries.map((a) => {
        const actor = a.actorId != null ? (names.get(a.actorId) ?? "Someone") : "System";
        const linkable = linkItems && a.itemId != null && a.kind !== "item.deleted";
        const content = (
          <>
            <Avatar name={actor} size={28} />
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-snug">
                <span className="font-semibold">{actor}</span> <span className="text-text/85">{a.message}</span>
              </p>
              <time className="text-xs text-muted" dateTime={a.createdAt} title={formatDateTime(a.createdAt)}>
                {timeAgo(a.createdAt, now)}
              </time>
            </div>
          </>
        );
        return (
          <li key={a.id}>
            {linkable ? (
              <Link href={`/p/${projectId}/items/${a.itemId}`} className="flex gap-3 px-4 py-3 hover:bg-surface-2">
                {content}
              </Link>
            ) : (
              <div className="flex gap-3 px-4 py-3">{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
