import { createContext, useContext } from 'react';
import { DEFAULT_LOCALE, type Locale } from './locale';

/** The language of the page, which dates follow too (not the browser's language). */
export const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

export const useLocale = () => useContext(LocaleContext);
