import { FLAVOURS, type Flavour } from '../model/day';
import { flavourTones } from './flavours';
import { useMessages } from '../messages';

export function FlavourPicker({ value, onChange, disabled = false, label }: { value: Flavour; onChange: (flavour: Flavour) => void; disabled?: boolean; label?: string }) {
  const m = useMessages();
  return <div role="group" aria-label={label ?? m.flavour} className="flex flex-wrap gap-1.5 touch:gap-1">
    {FLAVOURS.map(f => <button type="button" key={f} disabled={disabled} aria-label={m.flavours[f]} title={m.flavours[f]} aria-pressed={value===f} onClick={()=>onChange(f)} className={'grid size-9 touch:size-11 place-items-center rounded-full border-2 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40 ' + (value===f ? 'border-current' : 'border-transparent') + ' ' + flavourTones[f]}><span className="size-6 rounded-full bg-current opacity-80"/></button>)}
    <span className="w-full text-xs text-text-secondary">{m.flavours[value]}</span>
  </div>;
}
