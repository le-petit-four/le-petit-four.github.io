import { useState } from 'react';
import type { FormEvent } from 'react';
import { isImeKey } from '../../../shared/ime';
import { useMessages } from '../messages';

export const button = 'rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-text-primary hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50 transition-colors motion-reduce:transition-none';
export const primary = 'rounded-lg bg-primary px-3 py-2 text-sm font-medium text-on-primary hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50 transition-colors motion-reduce:transition-none';
export const input = 'min-w-0 rounded-lg border border-border bg-surface px-3 py-2 text-text-primary focus-visible:outline-2 focus-visible:outline-primary';
export const panel = 'rounded-2xl border border-border bg-surface p-4 sm:p-5';
export const smallButton = 'rounded-md px-3 py-2 text-sm font-medium text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40';

export function TitleForm({ label, onSave, onCancel }: {
  label: string;
  onSave: (title: string) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState('');
  const m = useMessages();
  function submit(event: FormEvent) {
    event.preventDefault();
    if (title.trim()) onSave(title.trim());
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
      <input autoFocus data-title-field aria-label={label} placeholder={label} className={`${input} flex-1`}
        value={title} maxLength={500} onChange={event => setTitle(event.target.value)}
        onKeyDown={event => { if (event.key === 'Escape' && !isImeKey(event)) { event.preventDefault(); onCancel(); } }} />
      <button className={primary} disabled={!title.trim()} type="submit">{m.save}</button>
      <button className={button} type="button" onClick={onCancel}>{m.cancel}</button>
    </form>
  );
}
