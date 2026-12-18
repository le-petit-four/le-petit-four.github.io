import { useState } from 'react';
import { findCategory, type Flavour } from '../model/day';
import { FlavourPicker } from './FlavourPicker';
import { input, primary } from './controls';

export function CategoryManager({ categories, onChange }: { categories: Record<string, Flavour>; onChange: (name: string, flavour: Flavour) => void }) {
  const [name, setName] = useState('');
  const [flavour, setFlavour] = useState<Flavour>('framboise');
  const existing = findCategory(categories, name);
  return <section aria-label="Categories">
    <p className=" text-xs text-text-secondary">Tasks in a category share its flavor; uncategorized tasks keep their own.</p>
    <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {Object.entries(categories).sort(([a], [b]) => a.localeCompare(b)).map(([category, f]) =>
        <div key={category} className={'rounded-lg border bg-surface p-3 ' + (category === existing ? 'border-primary ring-1 ring-primary' : 'border-border')}>
          <h3 className="mb-1 break-words text-sm font-medium">{category}</h3>
          <FlavourPicker label={'Flavor for ' + category} value={f} onChange={v => onChange(category, v)}/>
        </div>)}
    </div>
    <form className="mt-3 flex flex-wrap items-start gap-2" onSubmit={e => {
      e.preventDefault();
      if (!name.trim() || existing !== undefined) return;
      onChange(name.trim(), flavour);
      setName('');
    }}>
      <div className="min-w-32 flex-1">
        <input aria-label="New category" placeholder="New category" className={input + ' w-full'} value={name}
          aria-invalid={existing !== undefined} aria-describedby="new-category-hint" onChange={e => setName(e.target.value)}/>
        <p id="new-category-hint" role="status" className="mt-1 text-xs text-framboise">
          {existing !== undefined && `“${existing}” already exists. Change its flavor above.`}
        </p>
      </div>
      <FlavourPicker value={flavour} onChange={setFlavour} label="New category flavor"/>
      <button className={primary} disabled={!name.trim() || existing !== undefined} type="submit">Add category</button>
    </form>
  </section>;
}
