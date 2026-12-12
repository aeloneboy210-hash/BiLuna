import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FeatureGrid } from "@/components/FeatureGrid";
import { PortalFrame } from "@/components/portal/PortalFrame";
import { labAllowed } from "@/lib/ai/lab-allowed";
import type { Session } from "@/lib/auth/session";
import { featureHref, parseFeature, type Feature } from "@/lib/features";
import { getDict } from "@/lib/i18n/server";

export const metadata: Metadata = {
  title: "Test portal",
  robots: { index: false },
};

const FAKE: Session = {
  role: "patient",
  displayName: "Test Patient",
  isDemo: true,
  consented: true,
  lang: null,
  twoStep: false,
  needsTwoStep: false,
};

/** Preview links only: the patient menu, the Emergency button and the Features grid, with no sign-in. */
export default async function LabPortalPage() {
  if (!labAllowed()) notFound();
  const { dict, lang } = await getDict();
  // Chat tools open the no-sign-in test chat instead of the real one.
  const hrefFor = (f: Feature) => {
    if (f.id === "ask") return "/lab/chat";
    const tool = parseFeature(f.id);
    return tool ? `/lab/chat?f=${tool}` : featureHref(f);
  };
  return (
    <PortalFrame session={FAKE} dict={dict} lang={lang}>
      <h1 className="text-2xl font-bold sm:text-3xl">{dict.features.title}</h1>
      <p className="text-body">{dict.features.intro}</p>
      <FeatureGrid dict={dict} hrefFor={hrefFor} />
    </PortalFrame>
  );
}
