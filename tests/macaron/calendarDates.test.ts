import { expect, it } from 'vitest';
import { formatDate, shortDate, weekdayNames } from '../../src/apps/macaron/components/calendarDates';

it('writes dates in the language of the page', () => {
  expect(formatDate('2026-12-19', 'en')).toBe('Saturday, December 19, 2026');
  expect(formatDate('2026-12-19', 'zh-cn')).toBe('2026年12月19日星期六');
  expect(formatDate('2026-12-19', 'fr')).toBe('samedi 19 décembre 2026');
  expect(shortDate('2026-12-19', 'zh-cn')).toBe('12月19日');
});

it('names the weekdays from Monday, as the calendar grid starts', () => {
  expect(weekdayNames('en', 'short')).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  expect(weekdayNames('en', 'narrow').join('')).toBe('MTWTFSS');
  expect(weekdayNames('zh-cn', 'narrow').join('')).toBe('一二三四五六日');
});
