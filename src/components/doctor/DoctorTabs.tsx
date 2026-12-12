import Link from "next/link";
import type { DoctorTab } from "@/lib/consult/doctors";

/** The doctor home's New / Answered switch: plain links, so it works without JavaScript and the Back button. */
export function DoctorTabs({
  tab,
  counts,
  labels,
  label,
}: {
  tab: DoctorTab;
  counts: Record<DoctorTab, number>;
  labels: Record<DoctorTab, string>;
  /** What the group is, for screen readers. */
  label: string;
}) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {(["new", "answered"] as const).map((key) => (
        <Link
          key={key}
          href={key === "new" ? "/doctor" : "/doctor?tab=answered"}
          aria-current={tab === key ? "page" : undefined}
          className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold ${
            tab === key
              ? "border-brand bg-brand text-on-brand"
              : "border-line bg-surface text-ink hover:border-brand/50"
          }`}
        >
          {labels[key]}
          <span
            className={`rounded-full px-2 py-0.5 text-xs ${tab === key ? "bg-on-brand/20" : "bg-soft text-brand"}`}
          >
            {counts[key]}
          </span>
        </Link>
      ))}
    </nav>
  );
}
