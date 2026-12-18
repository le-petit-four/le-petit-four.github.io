import { localDate } from '../model/day';

/** A `YYYY-MM-DD` date in full, read at noon so no time zone shifts the day. */
export const formatDate = (date: string) => new Date(`${date}T12:00:00`)
  .toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

/** The same date in a few characters, for a card or list row. */
export const shortDate = (date: string) => new Date(`${date}T12:00:00`)
  .toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export function monthDates(month: Date) {
  const y = month.getFullYear(), m = month.getMonth();
  const start = (new Date(y,m,1).getDay() + 6) % 7;
  const total = new Date(y,m+1,0).getDate();
  return [...Array.from({length:start}, () => ''), ...Array.from({length:total}, (_,i) => localDate(new Date(y,m,i+1)))];
}
