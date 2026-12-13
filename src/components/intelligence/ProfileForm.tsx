"use client";

import { useActionState, useState, useTransition } from "react";
import {
  deleteProfileAction,
  saveProfileAction,
  setConsentAction,
  type ProfileState,
} from "@/app/(portal)/patient/intelligence/actions";
import type { HealthProfile } from "@/lib/health/profile-prompt";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { BLOOD_GROUPS, TEXT_FIELDS } from "@/lib/intelligence/profile-form";
import {
  ACTIVITY,
  ALCOHOL,
  bmi,
  PREGNANCY,
  SEXES,
  USE_LEVELS,
} from "@/lib/health/profile-prompt";

const inputClass =
  "min-h-11 w-full rounded-xl border border-field bg-surface px-3.5 text-[0.95rem] text-ink placeholder:text-muted";

/** The patient's health profile with the consent switch: review, correct, delete, and decide if BiLuna may use it. */
export function ProfileForm({
  profile,
  t,
}: {
  profile: HealthProfile | null;
  t: Dictionary["intelligence"];
}) {
  const [state, formAction, saving] = useActionState<ProfileState, FormData>(
    saveProfileAction,
    { status: "idle" },
  );
  const [deleteState, setDeleteState] = useState<ProfileState>({
    status: "idle",
  });
  const [consent, setConsent] = useState(profile?.useInChat ?? false);
  const [pending, startTransition] = useTransition();
  const [formKey, setFormKey] = useState(0);

  function toggleConsent() {
    const next = !consent;
    setConsent(next);
    startTransition(async () => {
      if (!(await setConsentAction(next))) setConsent(!next);
    });
  }

  function onDelete() {
    if (!window.confirm(t.confirmDelete)) return;
    startTransition(async () => {
      const result = await deleteProfileAction();
      setDeleteState(result);
      if (result.status === "deleted") {
        setConsent(false);
        setFormKey((k) => k + 1);
      }
    });
  }

  const shown = deleteState.status === "deleted" ? null : profile;
  const message =
    deleteState.status === "deleted"
      ? t.deleted
      : state.status === "saved"
        ? t.saved
        : state.status === "failed" || deleteState.status === "failed"
          ? t.saveFailed
          : null;

  const m = t.more;
  const bmiValue = bmi(shown?.heightCm, shown?.weightKg);
  const num = (
    name: string,
    label: string,
    value: number | null | undefined,
    min: number,
    max: number,
  ) => (
    <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
      {label}
      <input
        name={name}
        type="number"
        min={min}
        max={max}
        inputMode="numeric"
        defaultValue={value ?? ""}
        className={inputClass}
      />
    </label>
  );
  const select = <K extends string>(
    name: string,
    label: string,
    value: string | null | undefined,
    list: readonly K[],
    words: Record<K, string>,
  ) => (
    <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
      {label}
      <select name={name} defaultValue={value ?? ""} className={inputClass}>
        <option value="">{m.choose}</option>
        {list.map((k) => (
          <option key={k} value={k}>
            {words[k]}
          </option>
        ))}
      </select>
    </label>
  );
  const text = (
    name: string,
    label: string,
    value: string | null | undefined,
    max: number,
    placeholder?: string,
    wide = false,
  ) => (
    <label
      className={`flex flex-col gap-1.5 text-sm font-semibold text-ink ${wide ? "sm:col-span-2" : ""}`}
    >
      {label}
      <input
        name={name}
        maxLength={max}
        defaultValue={value ?? ""}
        placeholder={placeholder}
        autoComplete="off"
        className={inputClass}
      />
    </label>
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-4 rounded-2xl border border-tint bg-soft p-4">
        <div className="flex flex-col gap-1">
          <span id="consent-label" className="font-semibold text-ink">
            {t.consentTitle}
          </span>
          <span className="text-sm text-body">
            {consent ? t.consentOn : t.consentOff}
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={consent}
          aria-labelledby="consent-label"
          onClick={toggleConsent}
          disabled={pending}
          className={`relative mt-1 h-8 w-14 shrink-0 rounded-full transition-colors disabled:opacity-60 ${consent ? "bg-brand" : "bg-field"}`}
        >
          <span
            aria-hidden="true"
            className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-surface shadow transition-transform ${consent ? "translate-x-6" : ""}`}
          />
        </button>
      </div>

      <form
        key={formKey}
        action={formAction}
        onSubmit={() => setDeleteState({ status: "idle" })}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      >
        <p className="text-sm text-body sm:col-span-2">{m.intro}</p>

        <h3 className="text-base font-bold text-ink sm:col-span-2">
          {m.groups.about}
        </h3>
        {num("age", t.fields.age, shown?.age, 0, 120)}
        {select("sex", m.fields.sex, shown?.sex, SEXES, m.options.sex)}
        {num("heightCm", m.fields.heightCm, shown?.heightCm, 40, 250)}
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
          {m.fields.weightKg}
          <input
            name="weightKg"
            type="number"
            min={1}
            max={300}
            step={0.1}
            inputMode="decimal"
            defaultValue={shown?.weightKg ?? ""}
            className={inputClass}
          />
        </label>
        {bmiValue !== null ? (
          <p className="text-sm text-body sm:col-span-2">
            {m.bmi.replace("{n}", String(bmiValue))}
          </p>
        ) : null}
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink">
          {t.fields.bloodGroup}
          <select
            name="bloodGroup"
            defaultValue={shown?.bloodGroup ?? ""}
            className={inputClass}
          >
            <option value="">{t.chooseBlood}</option>
            {BLOOD_GROUPS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </label>
        {select(
          "pregnancy",
          m.fields.pregnancy,
          shown?.pregnancy,
          PREGNANCY,
          m.options.pregnancy,
        )}
        {text(
          "district",
          m.fields.district,
          shown?.district,
          TEXT_FIELDS.district,
          m.placeholders.district,
        )}
        {text(
          "occupation",
          m.fields.occupation,
          shown?.occupation,
          TEXT_FIELDS.occupation,
          m.placeholders.occupation,
        )}

        <h3 className="mt-2 text-base font-bold text-ink sm:col-span-2">
          {m.groups.history}
        </h3>
        {text(
          "conditions",
          t.fields.conditions,
          shown?.conditions,
          200,
          m.placeholders.conditions,
          true,
        )}
        {text(
          "allergies",
          t.fields.allergies,
          shown?.allergies,
          200,
          m.placeholders.allergies,
          true,
        )}
        {text(
          "medicines",
          t.fields.medicines,
          shown?.medicines,
          200,
          m.placeholders.medicines,
          true,
        )}
        {text(
          "surgeries",
          m.fields.surgeries,
          shown?.surgeries,
          200,
          m.placeholders.surgeries,
          true,
        )}
        {text(
          "familyHistory",
          m.fields.familyHistory,
          shown?.familyHistory,
          200,
          m.placeholders.familyHistory,
          true,
        )}
        {text(
          "disabilities",
          m.fields.disabilities,
          shown?.disabilities,
          200,
          m.placeholders.disabilities,
          true,
        )}
        {text(
          "vaccinations",
          m.fields.vaccinations,
          shown?.vaccinations,
          200,
          m.placeholders.vaccinations,
          true,
        )}

        <h3 className="mt-2 text-base font-bold text-ink sm:col-span-2">
          {m.groups.life}
        </h3>
        {select(
          "smoking",
          m.fields.smoking,
          shown?.smoking,
          USE_LEVELS,
          m.options.use,
        )}
        {select(
          "chewing",
          m.fields.chewing,
          shown?.chewing,
          USE_LEVELS,
          m.options.use,
        )}
        {select(
          "alcohol",
          m.fields.alcohol,
          shown?.alcohol,
          ALCOHOL,
          m.options.alcohol,
        )}
        {select(
          "activity",
          m.fields.activity,
          shown?.activity,
          ACTIVITY,
          m.options.activity,
        )}
        {num("sleepHours", m.fields.sleepHours, shown?.sleepHours, 0, 24)}
        {text(
          "diet",
          m.fields.diet,
          shown?.diet,
          TEXT_FIELDS.diet,
          m.placeholders.diet,
          true,
        )}
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-sm font-semibold text-on-brand hover:bg-aqua disabled:opacity-60"
          >
            {t.save}
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={pending}
            className="inline-flex min-h-11 items-center rounded-full border border-danger/40 px-5 text-sm font-semibold text-danger hover:bg-danger/10 disabled:opacity-60"
          >
            {t.deleteProfile}
          </button>
          {message ? (
            <span role="status" className="text-sm font-semibold text-ink">
              {message}
            </span>
          ) : null}
        </div>
      </form>
    </div>
  );
}
