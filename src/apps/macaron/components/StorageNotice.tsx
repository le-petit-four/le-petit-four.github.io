import { useRef, useState } from 'react';
import { Download, HardDrive, Share, Upload } from 'lucide-react';
import { useMessages } from '../messages';

// The shared button style, a size smaller on phones.
const backupButton = 'flex items-center gap-1 touch:min-h-11 rounded-lg border border-border bg-surface px-2 py-1.5 text-xs font-medium'
  + ' text-text-primary hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50'
  + ' transition-colors motion-reduce:transition-none sm:px-3 sm:py-2 sm:text-sm';

/**
 * The local-only warning and backup controls. On narrow screens the text
 * takes the full width with the buttons below, and the explanation folds
 * behind a toggle so the daily box stays near the top of the page.
 */
export function StorageNotice({ importError, onExport, onShare, onImport }: {
  importError: boolean;
  onExport: () => void;
  /** Omitted where the device cannot share a file. */
  onShare?: () => void;
  onImport: (file: File) => void;
}) {
  const m = useMessages();
  const [expanded, setExpanded] = useState(false);
  const backupInput = useRef<HTMLInputElement>(null);
  return <section aria-label={m.storage.label}
    className="flex flex-col gap-2 rounded-xl border border-crust/40 bg-crust/5 px-3 py-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
    <div className="flex min-w-0 items-start gap-2 sm:flex-[1_1_20rem]">
      <HardDrive size={17} className="mt-0.5 shrink-0 text-primary"/>
      <div id="macaron-storage-details" className="min-w-0 text-xs text-text-secondary">
        <strong className="text-text-primary">{m.storage.title}</strong>{' '}
        <span className={expanded ? '' : 'hidden sm:inline'}>
          {m.storage.details}
        </span>
        <button type="button" aria-expanded={expanded} aria-controls="macaron-storage-details"
          // A line of text, so its touch area reaches past it instead of its box growing.
          className="relative rounded px-1 font-medium text-primary touch:before:absolute touch:before:-inset-x-2 touch:before:-top-5 touch:before:-bottom-2 touch:before:content-[''] hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-primary sm:hidden"
          onClick={() => setExpanded(v => !v)}>
          {expanded ? m.storage.less : m.storage.more}
        </button>
      </div>
    </div>
    <div className="flex flex-wrap gap-1">
      <button className={backupButton} onClick={onExport}><Download size={15}/>{m.storage.exportBackup}</button>
      {onShare && <button className={backupButton} onClick={onShare}><Share size={15}/>{m.storage.shareBackup}</button>}
      <button className={backupButton} onClick={() => backupInput.current?.click()}><Upload size={15}/>{m.storage.restoreBackup}</button>
      <input ref={backupInput} aria-label={m.storage.file} type="file"
        accept="application/json,text/plain,.json,.txt" className="hidden"
        onChange={e => { const file = e.target.files?.[0]; if (file) onImport(file); e.target.value = ''; }}/>
    </div>
    {importError && <p role="alert" className="w-full text-xs text-framboise">{m.storage.importFailed}</p>}
  </section>;
}
