"use client";

import { useActionState, useContext, useState, useTransition } from "react";
import type {
  HelperFormState,
  UsernameFormState,
} from "@/app/(portal)/patient/medicine/actions";
import { Icon } from "@/components/ui/Icon";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { ScheduleRow } from "@/lib/medicine/logic";
import type { Helped, Helper, Invite } from "@/lib/medicine/store";
import {
  DoseButtons,
  inputClass,
  MedicineHandlersContext,
} from "./MedicineClient";

type T = Dictionary["medicine"];
export type Family = {
  username: string | null;
  helpers: Helper[];
  invites: Invite[];
  helping: { person: Helped; schedule: ScheduleRow[] }[];
};

const button =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors disabled:opacity-60";

function useConfirmed(action: (id: string) => Promise<boolean>) {
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const run = (id: string, confirmText: string | null) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setFailed(false);
    start(async () => {
      if (!(await action(id))) setFailed(true);
    });
  };
  return { pending, failed, run };
}

/** The patient's helpers (invite, see status, remove), invitations for them, and the people they help. */
export function FamilyHelper({
  t,
  family,
  today,
}: {
  t: T;
  family: Family;
  today: string;
}) {
  const h = t.helpers;
  const { inviteHelper, removeHelper, answerInvite, setUsername } = useContext(
    MedicineHandlersContext,
  );
  const [state, action, sending] = useActionState<HelperFormState, FormData>(
    inviteHelper,
    { status: "idle", key: 0 },
  );
  const [nameState, nameAction, savingName] = useActionState<
    UsernameFormState,
    FormData
  >(setUsername, { status: "idle", key: 0 });
  const [editingName, setEditingName] = useState(false);
  const remove = useConfirmed(removeHelper);
  const [answering, startAnswer] = useTransition();
  const [answerFailed, setAnswerFailed] = useState(false);
  const message =
    state.status === "idle"
      ? null
      : state.status === "sent"
        ? h.sent.replace("{u}", state.to ?? "")
        : h[state.status];
  const nameMessage =
    nameState.status === "idle"
      ? null
      : nameState.status === "ok"
        ? h.usernameSaved
        : nameState.status === "invalid"
          ? h.usernameRules
          : nameState.status === "taken"
            ? h.taken
            : nameState.status === "reserved"
              ? h.reserved
              : h.failed;
  const who = (name: string, username: string | null) =>
    username ? `${name} (@${username})` : name;

  return (
    <div className="flex flex-col gap-4">
      {family.invites.length ? (
        <div className="flex flex-col gap-2 rounded-2xl border-2 border-brand/40 bg-tint/40 p-4">
          <p className="text-sm font-bold text-ink">{h.invitesTitle}</p>
          {family.invites.map((i) => (
            <div
              key={i.id}
              className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="text-sm text-ink">
                {h.inviteFrom.replace(
                  "{who}",
                  who(i.patientName, i.patientUsername),
                )}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={answering}
                  onClick={() =>
                    startAnswer(async () => {
                      setAnswerFailed(!(await answerInvite(i.id, true)));
                    })
                  }
                  className={`${button} border-brand bg-brand text-on-brand hover:bg-aqua`}
                >
                  {h.accept}
                </button>
                <button
                  type="button"
                  disabled={answering}
                  onClick={() =>
                    startAnswer(async () => {
                      setAnswerFailed(!(await answerInvite(i.id, false)));
                    })
                  }
                  className={`${button} border-line bg-surface text-body hover:border-brand`}
                >
                  {h.decline}
                </button>
              </div>
            </div>
          ))}
          {answerFailed ? (
            <p className="text-xs text-danger">{h.failed}</p>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4">
        <p className="text-sm font-bold text-ink">{h.mine}</p>
        {family.username &&
        !editingName &&
        nameState.status !== "invalid" &&
        nameState.status !== "taken" &&
        nameState.status !== "reserved" ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-display text-lg font-bold text-brand">
              @{family.username}
            </span>
            <button
              type="button"
              onClick={() => setEditingName(true)}
              className={`${button} border-line bg-surface text-body hover:border-brand`}
            >
              {h.change}
            </button>
          </div>
        ) : (
          <form
            key={nameState.key}
            action={(fd) => {
              nameAction(fd);
              setEditingName(false);
            }}
            className="flex flex-col gap-2 sm:flex-row sm:items-end"
          >
            <label className="flex flex-1 flex-col gap-1.5 text-xs font-semibold text-muted">
              {family.username ? h.mine : h.mineNone}
              <span className="flex items-center gap-1">
                <span className="text-lg font-bold text-brand">@</span>
                <input
                  name="username"
                  required
                  minLength={3}
                  maxLength={21}
                  pattern="@?[A-Za-z][A-Za-z0-9._]{2,19}"
                  autoCapitalize="none"
                  autoComplete="off"
                  spellCheck={false}
                  defaultValue={family.username ?? ""}
                  placeholder="rahim_42"
                  className={inputClass}
                />
              </span>
            </label>
            <button
              type="submit"
              disabled={savingName}
              className={`${button} border-brand bg-brand px-6 text-on-brand hover:bg-aqua`}
            >
              {h.setUsername}
            </button>
          </form>
        )}
        {nameMessage ? (
          <p
            role={nameState.status === "ok" ? "status" : "alert"}
            className={`text-sm ${nameState.status === "ok" ? "text-ok" : "text-danger"}`}
          >
            {nameMessage}
          </p>
        ) : null}
        <p className="text-xs text-muted">{h.mineNote}</p>
      </div>

      <form
        key={state.key}
        action={action}
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
      >
        <label className="flex flex-1 flex-col gap-1.5 text-sm font-semibold text-ink">
          {h.username}
          <span className="flex items-center gap-1">
            <span className="text-lg font-bold text-brand">@</span>
            <input
              name="username"
              required
              minLength={3}
              maxLength={21}
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
              placeholder={h.usernamePh}
              className={inputClass}
            />
          </span>
        </label>
        <button
          type="submit"
          disabled={sending}
          className={`${button} border-brand bg-brand px-6 text-on-brand hover:bg-aqua`}
        >
          <Icon name="send" className="h-4 w-4" />
          {h.invite}
        </button>
      </form>
      {message ? (
        <p
          role={state.status === "sent" ? "status" : "alert"}
          className={`text-sm ${state.status === "sent" ? "font-semibold text-ok" : "text-danger"}`}
        >
          {message}
        </p>
      ) : null}

      {family.helpers.length ? (
        <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-surface">
          {family.helpers.map((x) => (
            <li
              key={x.id}
              className="flex items-center justify-between gap-3 px-4 py-2.5"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-ink">
                  {x.username ? `@${x.username}` : x.email}
                </span>
                <span className="text-xs text-muted">
                  {x.status === "active"
                    ? h.active.replace(
                        "{date}",
                        (x.acceptedAt ?? "").slice(0, 10),
                      )
                    : h.waiting}
                </span>
              </span>
              <button
                type="button"
                disabled={remove.pending}
                onClick={() => remove.run(x.id, h.confirmRemove)}
                className={`${button} border-line bg-surface text-danger hover:border-danger`}
              >
                {h.remove}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-body">{h.none}</p>
      )}
      {remove.failed ? <p className="text-xs text-danger">{h.failed}</p> : null}

      {family.helping.length ? (
        <div className="flex flex-col gap-3">
          <p className="text-base font-bold text-ink">{h.helpingTitle}</p>
          <p className="text-sm text-body">{h.helpingIntro}</p>
          {family.helping.map(({ person, schedule }) => (
            <div
              key={person.patientId}
              className="flex flex-col gap-3 rounded-2xl border border-brand/30 bg-surface p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 font-bold text-ink">
                  <Icon name="user" className="h-5 w-5 text-brand" />
                  {who(person.name, person.username)}
                </span>
                {person.helperRowId ? (
                  <button
                    type="button"
                    disabled={remove.pending}
                    onClick={() =>
                      remove.run(person.helperRowId as string, h.confirmLeave)
                    }
                    className={`${button} border-line bg-surface text-body hover:border-danger hover:text-danger`}
                  >
                    {h.leave}
                  </button>
                ) : null}
              </div>
              {schedule.length ? (
                <ol className="flex flex-col gap-2">
                  {schedule.map((r) => (
                    <li
                      key={`${r.medicineId}-${r.slot}`}
                      className="flex flex-col gap-2 rounded-xl border border-line p-3 lg:flex-row lg:items-center lg:justify-between"
                    >
                      <span className="text-sm">
                        <span className="font-display font-bold text-brand">
                          {r.slot}
                        </span>{" "}
                        <span className="font-semibold text-ink">
                          {r.name} {r.strength}
                        </span>
                        {r.instructions ? (
                          <span className="block text-xs text-body">
                            {r.instructions}
                          </span>
                        ) : null}
                      </span>
                      <DoseButtons
                        t={t}
                        medicineId={r.medicineId}
                        day={today}
                        slot={r.slot}
                        status={r.status}
                        label={`${person.name}: ${r.name} ${r.slot}`}
                      />
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-body">{h.noMedicines}</p>
              )}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
