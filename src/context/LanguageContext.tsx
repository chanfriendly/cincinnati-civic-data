import React, { createContext, useContext, useState, useEffect } from 'react'
import i18next from 'i18next'

export type Language = 'en' | 'es'

/**
 * Spanish is switched off for launch. Only the tab names, the Neighborhood
 * Explorer's measure names and a few Police tab strings go through
 * translation, so a Spanish visitor saw Spanish menus over English pages,
 * and browsers set to Spanish were switched to that mode without asking.
 * The plumbing stays: set this to true once src/i18n/es.json covers the
 * site, and the EN/ES toggle in the header comes back.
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
