import type { MouseEventHandler, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useLocale } from '../i18n/LocaleContext';
import { localePath } from '../i18n/locale';

/** Height and alignment of an app's header row, the same in every app. */
export const headerRow = 'flex min-h-14 items-center';
/** Width of the mark in a header. */
export const HEADER_MARK = 36;

/** An app's mark and name at the start of its header, together linking home. */
export function AppBrand({ name, mark, title, onClick }: {
  name: string;
  mark: ReactNode;
  title: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
}) {
  const locale = useLocale();
  return (
    <Link to={localePath(locale, '/')} title={title} onClick={onClick}
      className="flex min-h-11 min-w-0 items-center gap-2.5 transition-opacity hover:opacity-90">
      {mark}
      <span lang="fr" className="font-serif text-xl font-semibold tracking-tight text-text-primary">{name}</span>
    </Link>
  );
}
