import { useCallback } from "react"
import { APP_COPY } from "@/data/app-copy"
import { HOME_COPY, I18N } from "@/data/i18n"
import { TO_COPY, TO_LANGS } from "@/data/time-off-i18n"
import { useDemo } from "@/store/store"

export const LANGUAGES = [
  { code: "en", name: "English (US)" },
  { code: "en-GB", name: "English (UK)" },
  { code: "fr", name: "Français" },
  { code: "de", name: "Deutsch" },
  { code: "nl", name: "Nederlands" },
  { code: "pl", name: "Polski" },
]

/** A language's name in the interface language ("German" while in English), or "" when it is that language.
    Uses the browser's own translations, so no extra copy to maintain. */
export function languageIn(code: string, uiLang: string) {
  if (code === uiLang) return ""
  try {
    const name = new Intl.DisplayNames([uiLang], { type: "language" }).of(code) || ""
    return name.charAt(0).toLocaleUpperCase(uiLang) + name.slice(1)
  } catch {
    return ""
  }
}

/* English (UK) reuses the US English copy and swaps the words UK staff use.
   Draft list for Spiro's UK team to confirm; order matters (phrases before single words). */
const UK_TERMS: [RegExp, string][] = [
  [/\bPTO\b/g, "Annual leave"],
  [/\b([Pp])unch (in|out)\b/g, "$1unch_$2"],
  [/\b([Mm])issed punches\b/g, "$1issed clockings"],
  [/\b([Mm])issed punch\b/g, "$1issed clocking"],
  [/\bPunch_(in|out)\b/g, "Clock $1"],
  [/\bpunch_(in|out)\b/g, "clock $1"],
  [/\bPunched\b/g, "Clocked"], [/\bpunched\b/g, "clocked"],
  [/\bPunches\b/g, "Clockings"], [/\bpunches\b/g, "clockings"],
  [/\bPunch\b/g, "Clocking"], [/\bpunch\b/g, "clocking"],
  [/\bTime ?card(s?)\b/g, "Timesheet$1"], [/\btime ?card(s?)\b/g, "timesheet$1"],
  [/\bSick [Tt]ime\b/g, "Sick leave"], [/\bsick time\b/g, "sick leave"],
  [/\bTime[- ][Oo]ff\b/g, "Leave"], [/\btime[- ]off\b/g, "leave"],
  [/\b([Cc])olor/g, "$1olour"], [/\b(organ|author|recogn|priorit|summar|custom|final|synchron|initial|normal)iz/gi, "$1is"],
]
const ukify = (lang: string, s: string) => (lang === "en-GB" ? UK_TERMS.reduce((t, [re, to]) => t.replace(re, to), s) : s)

const fill = (value: string, vars: Record<string, string | number> = {}) =>
  value.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""))

/** Core prototype strings, with the Time Off title folded in as the original did. */
export function translate(lang: string, key: string) {
  if (key === "timeoff") return ukify(lang, TO_COPY.title[TO_LANGS.indexOf(lang)] || TO_COPY.title[0])
  return ukify(lang, I18N[lang]?.[key] || I18N.en[key] || key)
}
export const homeText = (lang: string, key: string) => ukify(lang, HOME_COPY[lang]?.[key] || HOME_COPY.en[key] || key)
export function toText(lang: string, key: string, vars?: Record<string, string | number>) {
  const row = TO_COPY[key] || [key]
  return ukify(lang, fill(row[TO_LANGS.indexOf(lang)] || row[0], vars))
}
export function appText(lang: string, key: string, vars?: Record<string, string | number>) {
  const row = APP_COPY[key]
  if (!row) return key
  return ukify(lang, fill(row[TO_LANGS.indexOf(lang)] || row[0], vars))
}

/** Translators bound to the current demo language. */
export function useT() {
  const lang = useDemo(st => st.s.lang)
  return {
    lang,
    t: useCallback((key: string) => translate(lang, key), [lang]),
    ht: useCallback((key: string) => homeText(lang, key), [lang]),
    tt: useCallback((key: string, vars?: Record<string, string | number>) => toText(lang, key, vars), [lang]),
    at: useCallback((key: string, vars?: Record<string, string | number>) => appText(lang, key, vars), [lang]),
  }
}
