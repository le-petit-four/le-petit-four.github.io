import { LANGUAGE_TAGS, type Locale } from '../../../shared/i18n/locale';
import { localDate } from '../model/day';

function format(options: Intl.DateTimeFormatOptions) {
  // Making a formatter is slow, and a calendar page needs a date for each day.
  const formatters: Partial<Record<Locale, Intl.DateTimeFormat>> = {};
  return (date: string, locale: Locale) => {
    const formatter = formatters[locale] ??= new Intl.DateTimeFormat(LANGUAGE_TAGS[locale], options);
    // Read at noon, so no time zone shifts the day.
    return formatter.format(new Date(`${date}T12:00:00`));
  };
}

// Each takes a `YYYY-MM-DD` date and the language of the page.
/** A date in full. */
export const formatDate = format({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
/** A date in a few characters, for a card or list row. */
export const shortDate = format({ month: 'short', day: 'numeric' });
/** A short date that may be in another year, for a date field. */
export const shortDateWithYear = format({ month: 'short', day: 'numeric', year: 'numeric' });
/** A date with its weekday, for a heading in the calendar. */
export const dayHeading = format({ weekday: 'short', month: 'long', day: 'numeric' });
export const monthHeading = format({ month: 'long', year: 'numeric' });

/** Weekday names in the calendar's order, which starts on Monday. */
export function weekdayNames(locale: Locale, weekday: 'narrow' | 'short'): string[] {
  const name = format({ weekday });
  return Array.from({ length: 7 }, (_, i) => name(`2024-01-0${i + 1}`, locale)); // a Monday to a Sunday
}

export function monthDates(month: Date) {
  const y = month.getFullYear(), m = month.getMonth();
  const start = (new Date(y,m,1).getDay() + 6) % 7;
  const total = new Date(y,m+1,0).getDate();
  return [...Array.from({length:start}, () => ''), ...Array.from({length:total}, (_,i) => localDate(new Date(y,m,i+1)))];
}
