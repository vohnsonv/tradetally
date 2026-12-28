import { ref } from 'vue'
import en from './locales/en.json'
import ptBR from './locales/pt-BR.json'
import es from './locales/es.json'
import { setDomTranslatorLocale } from './domTranslator'

export const LOCALE_STORAGE_KEY = 'locale'
export const DEFAULT_LOCALE = 'en'

export const SUPPORTED_LOCALES = [
  { value: 'en', label: 'English (US)' },
  { value: 'pt-BR', label: 'Português (Brasil)' },
  { value: 'es', label: 'Español' }
]

const messages = {
  en,
  'pt-BR': ptBR,
  es
}

function normalizeLocale(candidate) {
  if (!candidate || typeof candidate !== 'string') return DEFAULT_LOCALE
  if (messages[candidate]) return candidate
  const lower = candidate.toLowerCase()
  if (lower.startsWith('pt')) return 'pt-BR'
  if (lower.startsWith('es')) return 'es'
  if (lower.startsWith('en')) return 'en'
  return DEFAULT_LOCALE
}

function readInitialLocale() {
  if (typeof localStorage === 'undefined') return DEFAULT_LOCALE
  const raw = localStorage.getItem(LOCALE_STORAGE_KEY)
  if (!raw) return DEFAULT_LOCALE
  try {
    return normalizeLocale(JSON.parse(raw))
  } catch {
    return normalizeLocale(raw)
  }
}

export const locale = ref(readInitialLocale())

function applyDocumentLang(nextLocale) {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = nextLocale
  }
}

applyDocumentLang(locale.value)

export function setLocale(nextLocale) {
  const normalized = normalizeLocale(nextLocale)
  locale.value = normalized
  applyDocumentLang(normalized)
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(LOCALE_STORAGE_KEY, JSON.stringify(normalized))
  }
  setDomTranslatorLocale(normalized)
  return normalized
}

export function syncLocaleFromStorage() {
  const next = readInitialLocale()
  locale.value = next
  applyDocumentLang(next)
  setDomTranslatorLocale(next)
  return next
}

function lookup(obj, path) {
  if (!obj || !path) return undefined
  return path.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), obj)
}

export function t(key, params = null) {
  const active = messages[locale.value] || messages[DEFAULT_LOCALE]
  let value = lookup(active, key)
  if (value === undefined) {
    value = lookup(messages[DEFAULT_LOCALE], key)
  }
  if (typeof value !== 'string') {
    return key
  }
  if (!params) return value
  return value.replace(/\{(\w+)\}/g, (_, token) => (params[token] !== undefined ? String(params[token]) : `{${token}}`))
}

export function useI18n() {
  return {
    locale,
    availableLocales: SUPPORTED_LOCALES,
    setLocale,
    t
  }
}

export const i18nPlugin = {
  install(app) {
    app.config.globalProperties.$t = t
  }
}
