/**
 * Stock comfort lines ("I'm here with you", "আমি আপনার পাশে আছি") feel empty when they open every reply, and
 * testers said so (November). After BiLuna's first reply in a chat, a reply that still opens with them loses
 * those opening sentences. Only these set phrases count; a sentence that answers a feeling the patient named
 * in other words stays.
 */
const STOCK = [
  /\bI(?:['’]m| am) (?:here (?:with|for) you|right here)\b/i,
  /\bI (?:can )?understand\b/i,
  /\b(?:I['’]m|I am) (?:so |very |really )?sorry (?:to hear|you(?:['’]re| are))/i,
  /\bthat (?:sounds|must be|must feel) (?:really |very |so |quite )?(?:uncomfortable|painful|tough|hard|difficult|draining|exhausting|worrying|frustrating|unpleasant|tiring|awful)/i,
  /পাশে আছি/,
  /বুঝতে পারছি/,
  /শুনে (?:খুব |অনেক )?(?:খারাপ|কষ্ট) (?:লাগছে|লাগল)/,
  /নিশ্চয়ই (?:খুব |অনেক )?(?:অস্বস্তি|কষ্ট|খারাপ)/,
  /(?:দুঃখিত|দুঃখ পেলাম)/,
];

/** The first sentence of a paragraph: up to and including its end mark (. ! ? or the Bangla ।). */
const FIRST_SENTENCE = /^[^.!?।\n]*[.!?।]+\s*/u;

export function dropStockOpeners(text: string): string {
  let rest = text.trimStart();
  // At most the first two sentences, and only while each is a stock line.
  for (let i = 0; i < 2; i++) {
    const m = FIRST_SENTENCE.exec(rest);
    if (!m || !STOCK.some((re) => re.test(m[0]))) break;
    const after = rest.slice(m[0].length);
    // Never leave a reply with nothing in it.
    if (!after.trim()) break;
    rest = after.trimStart();
  }
  return rest;
}

/**
 * The screen already shows the sources and one confidence line. If the AI writes its own "Source: WHO …" line,
 * a second confidence line, or a line of bare web-page tags, those are taken out (the first confidence line,
 * the specific one, stays).
 */
export function dropRepeats(
  text: string,
  confidencePrefixes: string[],
): string {
  let seenConfidence = false;
  return text
    .split("\n")
    .filter((line) => {
      const t = line.trim();
      if (/^(?:sources?|references?|তথ্যসূত্র|উৎস|সূত্র)\s*[:：]/iu.test(t))
        return false;
      // A guideline page name on its own line ("NHS — Common cold"): the sources box under the answer lists them.
      if (/^[-*•]?\s*(?:WHO|NHS|CDC|UNICEF)\s+[—–-]\s+\S/.test(t)) return false;
      // Web-page code the AI sometimes adds (an empty <div> for a footnote): the chat shows plain text only.
      if (/^(?:<\/?[a-z][^>]*>\s*)+$/i.test(t)) return false;
      if (confidencePrefixes.some((p) => t.startsWith(p))) {
        if (seenConfidence) return false;
        seenConfidence = true;
      }
      return true;
    })
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
