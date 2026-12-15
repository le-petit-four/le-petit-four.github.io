import { FLAVOURS, type Flavour } from '../model/day';
import { flavourTones, flavourLabel } from './flavours';

export function FlavourPicker({ value, onChange, disabled = false, label = 'Flavour' }: { value: Flavour; onChange: (flavour: Flavour) => void; disabled?: boolean; label?: string }) {
  return <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
    {FLAVOURS.map(f => <button type="button" key={f} disabled={disabled} aria-label={flavourLabel(f)} title={flavourLabel(f)} aria-pressed={value===f} onClick={()=>onChange(f)} className={'grid size-9 place-items-center rounded-full border-2 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40 ' + (value===f ? 'border-current' : 'border-transparent') + ' ' + flavourTones[f]}><span className="size-6 rounded-full bg-current opacity-80"/></button>)}
    <span className="w-full text-xs text-text-secondary">{flavourLabel(value)}</span>
  </div>;
}
