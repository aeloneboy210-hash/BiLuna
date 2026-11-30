export type Lang = 'en' | 'bn'

export const LANG_COOKIE = 'biluna_lang'

/** Anything other than exactly 'bn' is English, so a missing or tampered cookie never breaks a page. */
export function parseLang(value: string | undefined): Lang {
  return value === 'bn' ? 'bn' : 'en'
}


/** Numbers in the reader's digits: ২ of ৩ in Bangla, 2 of 3 in English. */
export const localDigits = (text: string, lang: Lang) =>
  lang === 'bn' ? text.replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]) : text
