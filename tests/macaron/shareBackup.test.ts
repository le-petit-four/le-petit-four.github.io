// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { canShareBackup, shareBackup } from '../../src/apps/macaron/components/download';
import { emptyDocument } from '../../src/apps/macaron/model/day';
import { readDocument } from '../../src/apps/macaron/model/validate';

const sheet = (share: (data: ShareData) => Promise<void>, canShare = () => true) => {
  Object.defineProperty(navigator, 'share', { value: share, configurable: true });
  Object.defineProperty(navigator, 'canShare', { value: canShare, configurable: true });
};
afterEach(() => {
  Reflect.deleteProperty(navigator, 'share');
  Reflect.deleteProperty(navigator, 'canShare');
});

it('is offered only where a file can be shared', () => {
  Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
  expect(canShareBackup()).toBe(false);
  sheet(async () => {}, () => false);
  expect(canShareBackup()).toBe(false);
  sheet(async () => {});
  expect(canShareBackup()).toBe(true);
});

it('shares a text file that Restore can read', async () => {
  const share = vi.fn(async (_data: ShareData) => {});
  sheet(share);
  const doc = emptyDocument('2026-12-15');
  expect(await shareBackup(doc)).toBe('shared');
  const file = share.mock.calls[0][0].files![0];
  expect(file.name).toMatch(/^macaron-\d{4}-\d{2}-\d{2}\.txt$/);
  expect(file.type).toBe('text/plain');
  expect(readDocument(JSON.parse(await file.text()))?.doc).toEqual(doc);
});

it('tells a closed share sheet from a failure', async () => {
  sheet(async () => { throw new DOMException('Closed', 'AbortError'); });
  expect(await shareBackup({})).toBe('cancelled');
  sheet(async () => { throw new DOMException('Refused', 'NotAllowedError'); });
  expect(await shareBackup({})).toBe('failed');
});
