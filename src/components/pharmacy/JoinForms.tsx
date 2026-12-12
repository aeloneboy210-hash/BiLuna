"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import {
  applyAsPharmacistAction,
  applyAsPharmacyAction,
  type JoinState,
} from "@/lib/pharmacy/actions";
import type { Dictionary } from "@/lib/i18n/dictionaries";

type T = Dictionary["pharmacy"]["join"];
const field =
  "min-h-12 w-full rounded-xl border border-field bg-ground px-3.5 text-base text-ink placeholder:text-muted";
const label = "flex flex-col gap-1.5 text-sm font-semibold text-ink";
const hint = "text-xs font-normal text-muted";

function Message({ text }: { text: string | null }) {
  return (
    <p
      role="alert"
      aria-live="polite"
      className="min-h-5 text-sm font-semibold text-danger"
    >
      {text}
    </p>
  );
}

/** Pharmacy Council registration number, workplace and languages. Also used to send again after "not approved". */
export function PharmacistJoinForm({
  t,
  start = {},
}: {
  t: T;
  start?: { reg?: string; workplace?: string };
}) {
  const [state, action, pending] = useActionState<JoinState, FormData>(
    applyAsPharmacistAction,
    { error: null },
  );
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className={label}>
        {t.reg}
        <input
          name="reg"
          required
          maxLength={14}
          defaultValue={start.reg}
          autoCapitalize="characters"
          autoComplete="off"
          className={field}
        />
        <span className={hint}>{t.regHint}</span>
      </label>
      <label className={label}>
        {t.workplace}
        <input
          name="workplace"
          required
          minLength={2}
          maxLength={120}
          defaultValue={start.workplace}
          placeholder={t.workplacePh}
          className={field}
        />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold text-ink">
          {t.languages}
        </legend>
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-base">
            <input
              type="checkbox"
              name="languages"
              value="bn"
              defaultChecked
              className="h-5 w-5 accent-[var(--color-brand)]"
            />
            বাংলা
          </label>
          <label className="flex items-center gap-2 text-base">
            <input
              type="checkbox"
              name="languages"
              value="en"
              className="h-5 w-5 accent-[var(--color-brand)]"
            />
            English
          </label>
        </div>
      </fieldset>
      <Message text={state.error} />
      <Button type="submit" disabled={pending}>
        {pending ? t.sending : t.submit}
      </Button>
    </form>
  );
}

/** Pharmacy name, area, address, DGDA drug licence number and an optional shop phone. */
export function PharmacyJoinForm({
  t,
  start = {},
}: {
  t: T;
  start?: {
    name?: string;
    area?: string;
    address?: string;
    licence?: string;
    phone?: string | null;
  };
}) {
  const [state, action, pending] = useActionState<JoinState, FormData>(
    applyAsPharmacyAction,
    { error: null },
  );
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className={label}>
        {t.name}
        <input
          name="name"
          required
          minLength={2}
          maxLength={80}
          defaultValue={start.name}
          className={field}
        />
      </label>
      <label className={label}>
        {t.area}
        <input
          name="area"
          required
          minLength={2}
          maxLength={60}
          defaultValue={start.area}
          placeholder={t.areaPh}
          className={field}
        />
      </label>
      <label className={label}>
        {t.address}
        <input
          name="address"
          required
          minLength={5}
          maxLength={200}
          defaultValue={start.address}
          className={field}
        />
      </label>
      <label className={label}>
        {t.licence}
        <input
          name="licence"
          required
          maxLength={30}
          defaultValue={start.licence}
          autoCapitalize="characters"
          autoComplete="off"
          className={field}
        />
        <span className={hint}>{t.licenceHint}</span>
      </label>
      <label className={label}>
        {t.phone}
        <input
          name="phone"
          type="tel"
          inputMode="tel"
          maxLength={20}
          defaultValue={start.phone ?? ""}
          className={field}
        />
        <span className={hint}>{t.phoneHint}</span>
      </label>
      <Message text={state.error} />
      <Button type="submit" disabled={pending}>
        {pending ? t.sending : t.submit}
      </Button>
    </form>
  );
}
