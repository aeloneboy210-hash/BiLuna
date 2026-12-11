import 'server-only'
import { APICallError } from 'ai'
import { BusyError } from '@/lib/ai/cloudflare'
import type { Attachment } from '@/lib/health/attachment'
import { defaultGenerate, type Generate } from '@/lib/health/model'
import { parseRx, type Rx } from './prescription'

/**
 * The AI reads an uploaded prescription into plain fields, the way an experienced Bangladeshi pharmacist reads one.
 * It copies what is written and nothing more: no dose is added or changed, no medicine is named that is not on the
 * paper, and a word it cannot read is marked rather than guessed. The file is read once and not kept.
 */
export const READ_RX_INSTRUCTIONS = `You read one uploaded document for BiLuna, a patient's medicine helper in Bangladesh. Reply with JSON only.
If it is not a doctor's prescription (for example a lab report, a bill or an ordinary photo), reply {"isPrescription": false}.
If it is a prescription, reply:
{"isPrescription": true,
 "doctor": "the doctor's name as printed, or empty",
 "medicines": [
  {"line": "the number of the line on the paper",
   "form": "Tab, Cap, Syp, Susp, Inj, Drop, Cream and so on, as written, or empty",
   "name": "the medicine name exactly as written",
   "strength": "such as 500 mg, exactly as written, or empty",
   "pattern": "the dose pattern exactly as written, such as 1+0+1, ১+০+১, 0+0+1, ½+0+½, BD, TDS, HS or SOS, or empty",
   "instructions": "other instructions exactly as written, such as after meals, a/c, p/c, খাবারের পরে, or empty",
   "days": the number of days as a number (x 7d, 7 days, ৭ দিন, 1 month = 30), or null when not written,
   "genericWritten": "a generic name only if it is written on the paper, else empty",
   "clarity": "clear" | "unsure" | "unreadable",
   "alternative": "when unsure: the closest other reading of the name, else empty"}
 ]}
How to read: doctors here often write by hand, usually brand names (Napa, Seclo, Alatrol, Monas), patterns like 1+0+1 (morning + midday + night) and short forms: OD once a day, BD twice, TDS three times, QDS four times, HS at bedtime, SOS when needed, a/c before meals, p/c after meals, "x 7d" for 7 days.
Rules:
- Copy only what is written. Never add, fill in, correct or change a name, strength, pattern, instruction or number of days.
- "clear" only when you can read the medicine name with confidence. If you are not sure of the name, use "unsure" and give the closest other reading. If you cannot read the line, use "unreadable" and leave the name empty. Never guess.
- Include every medicine line in the order written, including unreadable ones. Do not include tests, advice or follow-up lines.
- Write the names in the script used on the paper. No explanations, no other text, JSON only.`

export type ReadRxResult = { ok: true; rx: Rx } | { ok: false; error: 'busy' | 'error' | 'notRx' }

export async function readPrescription(file: Attachment, deps: { generate?: Generate } = {}): Promise<ReadRxResult> {
  const generate = deps.generate ?? defaultGenerate
  try {
    const { text } = await generate({
      instructions: READ_RX_INSTRUCTIONS,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Read this prescription into the JSON described.' },
            { type: 'file', data: file.data, mediaType: file.mediaType, filename: file.name },
          ],
        },
      ],
    })
    const rx = parseRx(text)
    if (!rx) return { ok: false, error: 'error' }
    if (!rx.isPrescription) return { ok: false, error: 'notRx' }
    return { ok: true, rx }
  } catch (e) {
    if (e instanceof BusyError) return { ok: false, error: 'busy' }
    if (APICallError.isInstance(e) && e.statusCode === 429) return { ok: false, error: 'busy' }
    return { ok: false, error: 'error' }
  }
}
