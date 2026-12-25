import React, { createContext, useContext, useState, useEffect } from 'react'
import i18next from 'i18next'

export type Language = 'en' | 'es'

/**
 * Spanish is switched off, and nothing would change if it were on. The words
 * in src/i18n belong to the pages from before December 2026; the 2.0 pages
 * don't use them. The switch in the header comes back when this is true, but
 * the pages have to be translated first, by someone fluent.
 */
export const SPANISH_ENABLED = false

const STORAGE_KEY = 'cincy-lang'

/** The language to start in: English unless Spanish is enabled and chosen (or the browser asks for it). */
export function initialLanguage(): Language {
  if (!SPANISH_ENABLED) return 'en'
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'en' || saved === 'es') return saved
  } catch {
    // storage unavailable (privacy settings): fall through to the browser language
  }
  return navigator.language.startsWith('es') ? 'es' : 'en'
}

interface LanguageContextType {
  language: Language
  setLanguage: (lang: Language) => void
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined)

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(initialLanguage)

  useEffect(() => {
    if (i18next.language !== language) i18next.changeLanguage(language)
    // Screen readers pick their voice from the page language.
    document.documentElement.lang = language
  }, [language])

  const setLanguage = (lang: Language) => {
    const next = SPANISH_ENABLED ? lang : 'en'
    setLanguageState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // not remembered between visits; the choice still applies now
    }
  }

  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) {
    throw new Error('useLanguage must be used within LanguageProvider')
  }
  return context
}
