"use client";

import { useState } from "react";
import { secondarySmall } from "@/components/pharmacy/handlers";
import { verifyAuditAction } from "@/lib/security/actions";
import type { Dictionary } from "@/lib/i18n/dictionaries";

/** The owner's button that re-checks every fingerprint in the audit log. */
export function AuditCheck({ t }: { t: Dictionary["security"]["admin"] }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        className={`${secondarySmall} self-start`}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          const r = await verifyAuditAction().catch(() => null);
          setBusy(false);
          if (!r) setResult({ ok: false, text: "—" });
          else if (r.brokenAt === null)
            setResult({
              ok: true,
              text: t.intact.replace("{n}", String(r.total)),
            });
          else
            setResult({
              ok: false,
              text: t.broken.replace("{id}", String(r.brokenAt)),
            });
        }}
      >
        {busy ? t.checking : t.check}
      </button>
      {result ? (
        <p
          role="status"
          className={`text-sm font-semibold ${result.ok ? "text-ok" : "text-danger"}`}
        >
          {result.text}
        </p>
      ) : null}
    </div>
  );
}
