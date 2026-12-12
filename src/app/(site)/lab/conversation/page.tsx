import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { labAllowed } from "@/lib/ai/lab-allowed";
import { getDict } from "@/lib/i18n/server";
import { LabConversation } from "./LabConversation";

export const metadata: Metadata = {
  title: "Test conversation",
  robots: { index: false },
};

/** Preview links only (404 on the live site): the summary side sheet and the doctor–patient conversation. */
export default async function LabConversationPage() {
  if (!labAllowed()) notFound();
  const { dict, lang } = await getDict();
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8">
      <h1 className="text-2xl font-bold">
        Test: summary sheet and doctor–patient conversation
      </h1>
      <p className="text-body">
        Made-up messages. Nothing here is saved or sent.
      </p>
      <LabConversation dict={dict} lang={lang} />
    </main>
  );
}
