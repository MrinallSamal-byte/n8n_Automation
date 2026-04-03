import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";

export function SectionHeader({
  eyebrow,
  title,
  description,
  badge
}: {
  eyebrow: string;
  title: string;
  description: string;
  badge?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="space-y-3">
        <p className="text-xs uppercase tracking-[0.32em] text-muted">{eyebrow}</p>
        <div className="space-y-2">
          <h2 className="text-3xl font-semibold tracking-tight text-ink">{title}</h2>
          <p className="max-w-3xl text-sm text-muted">{description}</p>
        </div>
      </div>
      {badge ? <Badge>{badge}</Badge> : null}
    </div>
  );
}

