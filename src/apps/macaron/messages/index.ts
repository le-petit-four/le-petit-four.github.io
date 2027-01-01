import { useLocale } from '../../../shared/i18n/LocaleContext';
import type { Locale } from '../../../shared/i18n/locale';
import { en, type MacaronMessages } from './en';
import { fr } from './fr';
import { zhCn } from './zhCn';

// All three ship with Macaron: together they are small, and the language can
// change at once, with no state in which the text is still loading.
export const macaronMessages: Record<Locale, MacaronMessages> = { en, 'zh-cn': zhCn, fr };

export type { MacaronMessages };

/** Macaron's text in the language of the page. */
export const useMessages = () => macaronMessages[useLocale()];
