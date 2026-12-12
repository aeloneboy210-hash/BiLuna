"use client";

import { useState } from "react";
import { primarySmall, secondarySmall } from "@/components/pharmacy/handlers";
import {
  endSignInAction,
  signOutEverywhereAction,
  signOutOthersAction,
} from "@/lib/security/actions";
import type { SignIn } from "@/lib/security/logic";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Lang } from "@/lib/i18n/lang";

type T = Dictionary["security"];

const when = (iso: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Dhaka",
  }).format(new Date(iso));

/** Where the person is signed in, with ways to sign other devices out. */
export function SignIns({
  t,
  lang,
  initial,
  demo,
}: {
  t: T;
  lang: Lang;
  initial: SignIn[];
  demo: boolean;
}) {
  const [list, setList] = useState(initial);
  const [note, setNote] = useState<string | null>(null);
  const s = t.sessions;
  const run = async (work: () => Promise<SignIn[] | null>) => {
    setNote(null);
    const next = await work().catch(() => null);
    if (next) {
      setList(next);
      setNote(s.done);
    } else setNote(s.failed);
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-body">{s.intro}</p>
      <ul className="flex flex-col gap-2">
        {list.map((x) => (
          <li
            key={x.id}
            className={`flex flex-col gap-1 rounded-xl border p-3 ${x.current ? "border-brand/40 bg-tint/40" : "border-line bg-surface"}`}
          >
            <span className="font-semibold text-ink">
              {x.device}
              {x.current ? (
                <span className="ml-2 rounded-full bg-brand px-2 py-0.5 text-xs text-on-brand">
                  {s.this}
                </span>
              ) : null}
            </span>
            <span className="text-xs text-body">
              {s.signedIn.replace("{when}", when(x.signedInAt, lang))} ·{" "}
              {s.active.replace("{when}", when(x.lastActive, lang))}
              {x.network ? ` · ${s.network.replace("{ip}", x.network)}` : ""}
              {x.twoStep ? ` · ${s.twoStep}` : ""}
            </span>
            {!x.current && !demo ? (
              <button
                type="button"
                className={`${secondarySmall} mt-1 self-start`}
                onClick={() => void run(() => endSignInAction(x.id))}
              >
                {s.end}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {note ? (
        <p role="status" className="text-sm font-semibold text-ink">
          {note}
        </p>
      ) : null}
      {demo ? null : (
        <div className="flex flex-wrap gap-2">
          {list.some((x) => !x.current) ? (
            <button
              type="button"
              className={secondarySmall}
              onClick={() => void run(signOutOthersAction)}
            >
              {s.others}
            </button>
          ) : null}
          <form
            action={signOutEverywhereAction}
            onSubmit={(e) => {
              if (!window.confirm(s.confirmEverywhere)) e.preventDefault();
            }}
          >
            <button type="submit" className={primarySmall}>
              {s.everywhere}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
