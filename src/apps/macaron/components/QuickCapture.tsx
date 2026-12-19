import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { input, primary } from './controls';
import { FrenchName } from './FrenchName';
import { useMessages } from '../messages';

export function QuickCapture({ onAdd }: { onAdd: (title: string) => void }) {
  const [title, setTitle] = useState('');
  const m = useMessages();
  const field = useRef<HTMLInputElement>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onAdd(trimmed);
    setTitle('');
    field.current?.focus();
  }

  return (
    <section aria-labelledby="capture-heading" className="rounded-xl border border-crust/40 bg-surface px-4 py-3">
      <h2 id="capture-heading" className="font-serif text-lg">{m.capture.heading} <FrenchName name="capture" className="text-base"/></h2>
      <form onSubmit={submit} className="mt-2 flex flex-wrap items-center gap-2">
        <input ref={field} aria-label={m.capture.field} placeholder={m.capture.placeholder}
          className={`${input} min-h-11 min-w-[min(100%,16rem)] flex-1 border-dashed text-lg focus:border-solid`} value={title} maxLength={500}
          onChange={event => setTitle(event.target.value)} />
        <button type="submit" className={`${primary} flex min-h-11 items-center gap-2 px-4`} disabled={!title.trim()}>
          <Plus size={16} aria-hidden="true" /> {m.capture.add}
        </button>
      </form>

    </section>
  );
}
