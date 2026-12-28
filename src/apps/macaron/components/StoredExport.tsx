import { useState } from 'react';
import { loadRaw } from '../model/storage';
import { useMessages } from '../messages';
import { button } from './controls';
import { downloadJson } from './download';

/**
 * Exports what is in storage as it is, unchecked, for when the page cannot
 * show it. It reads storage itself and needs nothing from the page's state.
 */
export function StoredExport() {
  const m = useMessages();
  const [failed, setFailed] = useState(false);
  async function exportStored() {
    try {
      const stored = await loadRaw();
      if (stored === undefined) throw new Error('Nothing stored');
      setFailed(false);
      downloadJson(stored, 'macaron-saved');
    } catch { setFailed(true); }
  }
  return <>
    <button className={button} onClick={() => void exportStored()}>{m.storage.exportStored}</button>
    {failed && <p role="alert" className="w-full text-sm text-framboise">{m.storage.nothingStored}</p>}
  </>;
}
