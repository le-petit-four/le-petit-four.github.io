import { useState } from 'react';
import { type Flavour } from '../model/day';
import { FlavourPicker } from './FlavourPicker';
import { input, primary } from './controls';

export function CategoryManager({ categories, onChange }: { categories: Record<string, Flavour>; onChange: (name: string, flavour: Flavour) => void }) {
  const [name, setName] = useState('');
  const [flavour, setFlavour] = useState<Flavour>('framboise');
  return <section className="rounded-xl border border-border bg-background p-4">
    <h2 className="font-serif text-xl">Categories &amp; flavours</h2>
    <p className="mt-1 text-xs text-text-secondary">Macarons in a category share its flavour; uncategorised macarons keep their own.</p>
    <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(categories).sort(([a],[b])=>a.localeCompare(b)).map(([category, f])=><div key={category} className="rounded-lg border border-border bg-surface p-3"><h3 className="mb-1 break-words text-sm font-medium">{category}</h3><FlavourPicker label={'Flavour for '+category} value={f} onChange={v=>onChange(category,v)}/></div>)}</div>
    <form className="mt-3 flex flex-wrap items-start gap-2" onSubmit={e=>{e.preventDefault(); if(name.trim()){onChange(name.trim(),flavour);setName('');}}}>
      <input aria-label="New category" placeholder="New category" className={input+' min-w-32 flex-1'} value={name} onChange={e=>setName(e.target.value)}/>
      <FlavourPicker value={flavour} onChange={setFlavour} label="New category flavour"/>
      <button className={primary} disabled={!name.trim()} type="submit">Add category</button>
    </form>
  </section>;
}
