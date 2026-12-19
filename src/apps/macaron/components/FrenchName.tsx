import { useMessages } from '../messages';

/** The French name beside a heading. The French version shows it as the heading itself. */
export function FrenchName({ name, className = 'text-sm' }: { name: 'box' | 'ideas' | 'capture' | 'showcase' | 'bites'; className?: string }) {
  const text = useMessages().french[name];
  return text ? <span className={className + ' whitespace-nowrap font-normal text-text-secondary'}>· <span lang="fr">{text}</span></span> : null;
}
