import type { Flavour } from '../model/day';

export const flavourTones: Record<Flavour, string> = {
  framboise: 'text-framboise', pistache: 'text-pistache', lavande: 'text-lavande',
  citron: 'text-citron', myrtille: 'text-myrtille', chocolat: 'text-chocolat',
};
export const flavourLabel = (f: Flavour) => f[0].toUpperCase() + f.slice(1);
