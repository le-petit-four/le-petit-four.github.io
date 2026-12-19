import { useState } from 'react';
import { findCategory, type Flavour } from '../model/day';
import { FlavourPicker } from './FlavourPicker';
import { input, primary } from './controls';
import { useLocale } from '../../../shared/i18n/LocaleContext';
import { LANGUAGE_TAGS } from '../../../shared/i18n/locale';
import { useMessages } from '../messages';

export function CategoryManager({ categories, onChange }: { categories: Record<string, Flavour>; onChange: (name: string, flavour: Flavour) => void }) {
  const m = useMessages();
  const locale = useLocale();
  const [name, setName] = useState('');
  const [flavour, setFlavour] = useState<Flavour>('framboise');
  const existing = findCategory(categories, name);
  return <section aria-label={m.tasks.categories}>
    <p className=" text-xs text-text-secondary">{m.categories.note}</p>
    <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {Object.entries(categories).sort(([a], [b]) => a.localeCompare(b, LANGUAGE_TAGS[locale])).map(([category, f]) =>
        <div key={category} className={'rounded-lg border bg-surface p-3 ' + (category === existing ? 'border-primary ring-1 ring-primary' : 'border-border')}>
          <h3 className="mb-1 break-words text-sm font-medium">{category}</h3>
          <FlavourPicker label={m.categories.flavourFor(category)} value={f} onChange={v => onChange(category, v)}/>
        </div>)}
    </div>
    <form className="mt-3 flex flex-wrap items-start gap-2" onSubmit={e => {
      e.preventDefault();
      if (!name.trim() || existing !== undefined) return;
      onChange(name.trim(), flavour);
      setName('');
    }}>
      <div className="min-w-32 flex-1">
        <input aria-label={m.categories.new} placeholder={m.categories.new} className={input + ' w-full'} value={name}
          aria-invalid={existing !== undefined} aria-describedby="new-category-hint" onChange={e => setName(e.target.value)}/>
        <p id="new-category-hint" role="status" className="mt-1 text-xs text-framboise">
          {existing !== undefined && m.categories.exists(existing)}
        </p>
      </div>
      <FlavourPicker value={flavour} onChange={setFlavour} label={m.categories.newFlavour}/>
      <button className={primary} disabled={!name.trim() || existing !== undefined} type="submit">{m.categories.add}</button>
    </form>
  </section>;
}
