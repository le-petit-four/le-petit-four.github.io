import { localDate } from '../model/day';

/** Browsers share only some kinds of file, and JSON is not one of them everywhere; text is, and Restore reads it. */
const backupFile = (value: unknown) => new File([JSON.stringify(value, null, 2)], `macaron-${localDate()}.txt`, { type: 'text/plain' });

/** Whether this device has a share sheet that takes a file. */
export function canShareBackup(): boolean {
  return typeof navigator.canShare === 'function' && navigator.canShare({ files: [backupFile(null)] });
}

/** Opens the share sheet with the document. Closing it is not a failure. */
export async function shareBackup(value: unknown): Promise<'shared' | 'cancelled' | 'failed'> {
  try {
    await navigator.share({ files: [backupFile(value)] });
    return 'shared';
  } catch (reason) {
    return reason instanceof DOMException && reason.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}

/** Hands the person a JSON file, named with today's date. */
export function downloadJson(value: unknown, name = 'macaron') {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name}-${localDate()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
