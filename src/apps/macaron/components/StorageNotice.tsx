import { useRef, useState } from 'react';
import { Download, HardDrive, Upload } from 'lucide-react';

// The shared button style, a size smaller on phones.
const backupButton = 'flex items-center gap-1 rounded-lg border border-border bg-surface px-2 py-1.5 text-xs font-medium'
  + ' text-text-primary hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50'
  + ' transition-colors motion-reduce:transition-none sm:px-3 sm:py-2 sm:text-sm';

/**
 * The local-only warning and backup controls. On narrow screens the text
 * takes the full width with the buttons below, and the explanation folds
 * behind a toggle so the daily box stays near the top of the page.
 */
export function StorageNotice({ importError, onExport, onImport }: {
  importError: string;
  onExport: () => void;
  onImport: (file: File) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const backupInput = useRef<HTMLInputElement>(null);
  return <section aria-label="Local storage and backups"
    className="flex flex-col gap-2 rounded-xl border border-crust/40 bg-crust/5 px-3 py-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
    <div className="flex min-w-0 items-start gap-2 sm:flex-[1_1_20rem]">
      <HardDrive size={17} className="mt-0.5 shrink-0 text-primary"/>
      <div id="macaron-storage-details" className="min-w-0 text-xs text-text-secondary">
        <strong className="text-text-primary">Early preview · Local storage only.</strong>{' '}
        <span className={expanded ? '' : 'hidden sm:inline'}>
          Your macarons are saved in this browser profile for this website (IndexedDB), not in an account.
          They do not sync across devices, browsers or site addresses.
          Clearing site data or using private browsing can erase them.
          Export a backup before switching devices, clearing data or trying new versions.
        </span>
        <button type="button" aria-expanded={expanded} aria-controls="macaron-storage-details"
          className="rounded px-1 font-medium text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-primary sm:hidden"
          onClick={() => setExpanded(v => !v)}>
          {expanded ? 'Show less' : 'Why it matters'}
        </button>
      </div>
    </div>
    <div className="flex flex-wrap gap-1">
      <button className={backupButton} onClick={onExport}><Download size={15}/>Export backup</button>
      <button className={backupButton} onClick={() => backupInput.current?.click()}><Upload size={15}/>Restore backup</button>
      <input ref={backupInput} aria-label="Restore Macaron backup file" type="file"
        accept="application/json,text/plain,.json,.txt" className="hidden"
        onChange={e => { const file = e.target.files?.[0]; if (file) onImport(file); e.target.value = ''; }}/>
    </div>
    {importError && <p role="alert" className="w-full text-xs text-framboise">{importError}</p>}
  </section>;
}
