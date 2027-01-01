import { useId, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import type { Change } from '../model/compare';
import { changeText } from './changeText';
import { smallButton } from './controls';
import { useMessages } from '../messages';
import { useLocale } from '../../../shared/i18n/LocaleContext';

/**
 * Says what another tab changed on this page, until it is dismissed. It sits
 * in the header, so it is in sight wherever the page is scrolled to.
 */
export function UpdateNotice({ changes, onDismiss }: { changes: Change[]; onDismiss: () => void }) {
  const m = useMessages();
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const list = useId();
  const count = (kind: Change['kind']) => changes.filter(c => c.kind === kind).length;
  const added = count('added'), completed = count('completed'), removed = count('removed');
  return <section aria-label={m.updates.label} className="animate-in fade-in border-t border-border bg-primary/5 motion-reduce:animate-none">
    <div className="mx-auto max-w-[1500px] px-4 py-1 text-sm sm:px-6">
      <div className="flex items-center gap-2">
        <RefreshCw size={16} className="shrink-0 text-primary" aria-hidden="true"/>
        <p role="status" className="min-w-0 flex-1 break-words">{m.updates.fromTab(added, completed, removed, changes.length - added - completed - removed)}</p>
        <button type="button" className={smallButton + ' shrink-0'} aria-expanded={open} aria-controls={list} onClick={() => setOpen(v => !v)}>
          {open ? m.updates.hide : m.updates.show}
        </button>
        <button type="button" className={smallButton + ' grid shrink-0 place-items-center px-2'} aria-label={m.updates.dismiss} title={m.updates.dismiss} onClick={onDismiss}><X size={18}/></button>
      </div>
      <ul id={list} hidden={!open} className="max-h-[40dvh] list-disc space-y-1 overflow-y-auto py-2 pl-10 pr-2">
        {changes.map((change, i) => <li key={i} className="break-words">{changeText(change, m, locale)}</li>)}
      </ul>
    </div>
  </section>;
}

/** Marks a card whose task another tab changed, while the notice is there. */
export function ChangedMark() {
  const m = useMessages();
  return <span className="pointer-events-none absolute -left-1 -top-1 z-10 size-3.5 rounded-full border-2 border-surface bg-primary">
    <span className="sr-only">{m.updates.mark}</span>
  </span>;
}
