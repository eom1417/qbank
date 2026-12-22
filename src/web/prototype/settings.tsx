import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { ReadingPrefs } from '../design-system/components/xr/study/StudyDialogs.js';
import { PROTO_TEXT, type ProtoKey } from './proto-text.js';

type Lang = 'en' | 'ar';
export interface ProtoSettings {
  prefs: ReadingPrefs;
  lang: Lang;
  arabicFont: 'plex' | 'noto';
  latency: number;
  failNext: boolean;
}

const KEY = 'qbank-xr-prototype';
const DEFAULTS: ProtoSettings = {
  prefs: { step: 3, appearance: 'clinic', theme: 'light' },
  lang: 'en',
  arabicFont: 'plex',
  latency: 350,
  failNext: false,
};

function load(): ProtoSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<ProtoSettings>;
    return { ...DEFAULTS, ...saved, failNext: false };
  } catch {
    return DEFAULTS;
  }
}

/** Mirrors the settings onto <html>, where every design token reads them. */
function apply(s: ProtoSettings) {
  const root = document.documentElement;
  root.dataset['xRoot'] = '';
  root.dataset['xAppearance'] = s.prefs.appearance;
  root.dataset['xTheme'] = s.prefs.theme;
  root.dataset['xStep'] = String(s.prefs.step);
  root.dataset['xArabic'] = s.arabicFont;
  root.lang = s.lang;
  root.dir = s.lang === 'ar' ? 'rtl' : 'ltr';
}

interface Ctx {
  settings: ProtoSettings;
  update(change: Partial<ProtoSettings>): void;
}
const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(load);
  useEffect(() => {
    apply(settings);
    localStorage.setItem(KEY, JSON.stringify(settings));
  }, [settings]);
  const update = (change: Partial<ProtoSettings>) => setSettings((s) => ({ ...s, ...change }));
  return (
    <SettingsContext.Provider value={{ settings, update }}>{children}</SettingsContext.Provider>
  );
}

export function useSettings(): Ctx {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings outside SettingsProvider');
  return ctx;
}

/** The prototype's words in the current interface language. */
export function useProtoText() {
  const { lang } = useSettings().settings;
  return (key: ProtoKey) => PROTO_TEXT[lang][key];
}
