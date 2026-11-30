/**
 * What BiLuna says out loud for a reply: the words only. Marks, list bullets, emoji and links are dropped,
 * the "How sure I am" line is kept (it matters), and the text is cut into short pieces at sentence ends,
 * because some phones stop reading a long piece halfway.
 */
export function speakable(text: string, lang: 'bn' | 'en' = 'en'): string {
  return sayName(text, lang)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) =>
      line
        .replace(/\[\[[^\]]*\]\]/g, '')
        .replace(/https?:\/\/\S+/g, '')
        .replace(/^(?:[•*\-–]|\d+[.)])\s+/u, '')
        .replace(/\*\*|__|`/g, '')
        .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(Boolean)
    .map((line) => (/[.!?।:]$/u.test(line) ? line : `${line}.`))
    .join(' ')
}

/**
 * Phone voices guess made-up words: English voices said "Bai Luna". A spoken spelling makes them say it right
 * ("Bee-Luna"); in Bangla speech the Bangla name is used.
 */
function sayName(text: string, lang: 'bn' | 'en'): string {
  return text.replace(/\bBiLuna\b/g, lang === 'bn' ? 'বিলুনা' : 'Bee Luna')
}

const MAX_PIECE = 180

export function speechPieces(text: string): string[] {
  const sentences = text.match(/[^.!?।]+[.!?।]+|[^.!?।]+$/gu) ?? []
  const pieces: string[] = []
  let current = ''
  for (const raw of sentences) {
    const s = raw.trim()
    if (!s) continue
    if (current && (current + ' ' + s).length > MAX_PIECE) {
      pieces.push(current)
      current = s
    } else current = current ? `${current} ${s}` : s
    // A single very long sentence is cut at its commas.
    while (current.length > MAX_PIECE * 1.5) {
      const cut = current.lastIndexOf(',', MAX_PIECE) > 40 ? current.lastIndexOf(',', MAX_PIECE) + 1 : MAX_PIECE
      pieces.push(current.slice(0, cut).trim())
      current = current.slice(cut).trim()
    }
  }
  if (current) pieces.push(current)
  return pieces
}
