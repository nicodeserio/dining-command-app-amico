/**
 * Tiny global language context. Uses storage to persist user choice.
 */
import React, { createContext, useContext, useEffect, useState } from "react";

import { storage } from "@/src/utils/storage";

import { Lang } from "./i18n";

const LANG_KEY = "delfino_lang";

type Ctx = { lang: Lang; setLang: (l: Lang) => void };

const LangContext = createContext<Ctx>({ lang: "it", setLang: () => {} });

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("it");

  useEffect(() => {
    (async () => {
      const stored = await storage.getItem<string>(LANG_KEY, "it");
      if (stored && ["it", "en", "de"].includes(stored)) setLangState(stored as Lang);
    })();
  }, []);

  const setLang = (l: Lang) => {
    setLangState(l);
    storage.setItem(LANG_KEY, l);
  };

  return <LangContext.Provider value={{ lang, setLang }}>{children}</LangContext.Provider>;
}

export function useLang(): Ctx {
  return useContext(LangContext);
}
