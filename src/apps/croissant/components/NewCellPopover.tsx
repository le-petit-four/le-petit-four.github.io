import React, { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Plus, X, Grid2X2, Sigma, Calculator, Triangle, Sparkles, FileText, AlignLeft, ChevronDown, type LucideIcon } from 'lucide-react';
import '../engine/mathliveSetup';
import { TEMPLATE_OPTIONS, type TemplateOption } from './templateOptions';
import { Sheet } from '../../../shared/ui/Sheet';
import { usePresence } from '../../../shared/motion/usePresence';

interface NewCellPopoverProps {
  onAddMathCell: (initialLatex?: string) => void;
  onAddTextCell: (initialContent?: string) => void;
  onAddPlainCell?: (initialContent?: string) => void;
  dropDirection?: 'down' | 'up';
  /** Show the templates in a bottom sheet instead of a flyout. */
  stacked?: boolean;
}

function MathTemplateCard({ tpl, onSelect }: { tpl: TemplateOption; onSelect: () => void }) {
  const mfRef = useRef<any>(null);

  useEffect(() => {
    if (tpl.type === 'math' && tpl.latex) {
      const mf = mfRef.current;
      if (mf) {
        mf.value = tpl.latex;
        mf.readOnly = true;
        if (mf.shadowRoot && !mf.shadowRoot.querySelector('style[data-preview-pointer-style]')) {
          const style = document.createElement('style');
          style.setAttribute('data-preview-pointer-style', 'true');
          style.textContent = `* { pointer-events: none !important; user-select: none !important; }`;
          mf.shadowRoot.appendChild(style);
        }
      }
    }
  }, [tpl]);

  return (
    <button
      type="button"
      onClick={onSelect}
      className="group flex flex-col items-start gap-1.5 p-2.5 bg-background hover:bg-primary/10 border border-border/80 hover:border-primary/50 rounded-xl transition-all hover:shadow-md cursor-pointer text-left w-full relative overflow-hidden"
    >
      <div className="flex items-center justify-between w-full pointer-events-none">
        <span className="min-w-0 text-xs font-semibold text-text-primary group-hover:text-primary transition-colors flex items-center gap-1.5">
          {tpl.type === 'text' && <FileText size={13} className="text-primary shrink-0" />}
          <span className="truncate" title={tpl.title}>{tpl.title}</span>
        </span>
        <Plus size={13} className="shrink-0 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>

      {/* The "Display only" badge sits on the preview, not beside the title,
          so titles keep one line in a narrow sidebar. */}
      <div className={`relative w-full flex items-center justify-center pt-2 ${tpl.displayOnly ? 'pb-4' : 'pb-2'} px-1 bg-surface/70 rounded-lg border border-border/40 pointer-events-none min-h-[42px] overflow-hidden text-xs text-text-secondary`}>
        {tpl.displayOnly && (
          <span
            className="absolute bottom-1 right-1 whitespace-nowrap px-1 py-px rounded text-[8px] leading-none font-semibold uppercase tracking-wide text-text-secondary bg-surface-hover/90 border border-border/60"
            title="Shown in the cell, but not evaluated or plotted yet"
          >
            Display only
          </span>
        )}
        {tpl.type !== 'math' ? (
          <span className="font-mono text-[11px] line-clamp-2 text-primary px-1">{tpl.content}</span>
        ) : (
          React.createElement('math-field', {
            ref: mfRef,
            'read-only': true,
            tabIndex: -1,
            'aria-hidden': true,
            style: {
              backgroundColor: 'transparent',
              border: 'none',
              outline: 'none',
              fontSize: '14px',
              color: 'inherit',
              cursor: 'pointer',
              pointerEvents: 'none',
              userSelect: 'none'
            }
          })
        )}
      </div>
    </button>
  );
}

type CategoryTab = 'text' | 'matrix' | 'calculus' | 'algebra' | 'geometry';

const CATEGORY_TABS: { id: CategoryTab; label: string; Icon: LucideIcon }[] = [
  { id: 'text', label: 'Text', Icon: FileText },
  { id: 'matrix', label: 'Matrix', Icon: Grid2X2 },
  { id: 'calculus', label: 'Calculus', Icon: Sigma },
  { id: 'algebra', label: 'Algebra', Icon: Calculator },
  { id: 'geometry', label: 'Geometry', Icon: Triangle },
];

interface NewCellMenuItem {
  key: string;
  label: string;
  title: string;
  Icon: LucideIcon;
  iconClass: string;
  run: () => void;
}

/** Which overlay is open: never the New cell menu and the Templates flyout together. */
type OpenPanel = 'none' | 'menu' | 'templates';

export default function NewCellPopover({ onAddMathCell, onAddTextCell, onAddPlainCell, dropDirection = 'down', stacked = false }: NewCellPopoverProps) {
  const [openPanel, setOpenPanel] = useState<OpenPanel>('none');
  const [activeItem, setActiveItem] = useState(0);
  const [categoryTab, setCategoryTab] = useState<CategoryTab>('matrix');
  const containerRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const templatesButtonRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const baseId = useId();
  const menuButtonId = `${baseId}-new-cell-button`;
  const menuId = `${baseId}-new-cell-menu`;
  const templatesId = `${baseId}-templates`;

  const menuOpen = openPanel === 'menu';
  const templatesOpen = openPanel === 'templates';
  // Both stay mounted briefly after closing, for their exit animation.
  const menuPresence = usePresence(menuOpen);
  const templatesPresence = usePresence(templatesOpen);

  const menuItems: NewCellMenuItem[] = [
    {
      key: 'math',
      label: 'Math',
      title: 'Mathematical expression cell (e.g. y = sin(x))',
      Icon: Plus,
      iconClass: 'text-primary',
      run: () => onAddMathCell(''),
    },
    {
      key: 'markdown',
      label: 'Markdown',
      title: 'Formatted Markdown note with inline $math$ and block $$math$$',
      Icon: FileText,
      iconClass: 'text-primary',
      run: () => onAddTextCell(''),
    },
  ];
  if (onAddPlainCell) {
    menuItems.push({
      key: 'plain',
      label: 'Plain text',
      title: 'Unformatted plain text note or log',
      Icon: AlignLeft,
      iconClass: 'text-myrtille',
      run: () => onAddPlainCell(''),
    });
  }

  // Close whichever panel is open on a pointer press outside the component.
  useEffect(() => {
    if (openPanel === 'none') return;
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenPanel('none');
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [openPanel]);

  // Keep keyboard focus on the active item while the menu is open.
  useEffect(() => {
    if (menuOpen) itemRefs.current[activeItem]?.focus();
  }, [menuOpen, activeItem]);

  function openMenu(index: number) {
    setActiveItem(index);
    setOpenPanel('menu');
  }

  function closeMenu(returnFocus: boolean) {
    setOpenPanel('none');
    if (returnFocus) menuButtonRef.current?.focus();
  }

  function handleMenuButtonKeyDown(e: ReactKeyboardEvent<HTMLButtonElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      openMenu(0);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      openMenu(menuItems.length - 1);
    }
  }

  function handleMenuKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    const count = menuItems.length;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActiveItem((i) => (i + 1) % count);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActiveItem((i) => (i - 1 + count) % count);
        break;
      case 'Home':
        e.preventDefault();
        setActiveItem(0);
        break;
      case 'End':
        e.preventDefault();
        setActiveItem(count - 1);
        break;
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        closeMenu(true);
        break;
      case 'Tab':
        // Let focus move on naturally; just dismiss the menu.
        setOpenPanel('none');
        break;
    }
  }

  function chooseItem(item: NewCellMenuItem) {
    // Focus is not returned to the trigger: the new cell requests focus itself.
    setOpenPanel('none');
    item.run();
  }

  const filtered = TEMPLATE_OPTIONS.filter((t) => t.category === categoryTab);

  const templatesBody = (
    <>
      {/* Category tabs: icon-only until the row is wide enough for every label. */}
      <div className="@container">
        <div className="flex gap-1 p-1 bg-background/60 rounded-xl border border-border/60" role="group" aria-label="Template category">
          {CATEGORY_TABS.map(({ id, label, Icon }) => {
            const selected = categoryTab === id;
            const selectedClass = id === 'text'
              ? 'bg-primary/20 text-primary border-primary/30'
              : 'bg-primary/20 text-primary border-primary/30';
            return (
              <button
                key={id}
                type="button"
                onClick={() => setCategoryTab(id)}
                aria-pressed={selected}
                aria-label={label}
                title={label}
                className={`flex-1 min-w-0 py-1 px-1 touch:min-h-11 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap transition-all cursor-pointer ${
                  selected ? selectedClass : 'border-transparent text-text-secondary hover:text-text-primary'
                }`}
              >
                <Icon size={12} className="shrink-0" />
                <span className="hidden @min-[24rem]:inline">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Rendered Structure Templates Grid */}
      <div className={`grid grid-cols-2 gap-2 ${stacked ? '' : 'max-h-60 overflow-y-auto pr-1'}`}>
        {filtered.map((tpl) => (
          <MathTemplateCard
            key={tpl.id}
            tpl={tpl}
            onSelect={() => {
              if (tpl.type === 'text') {
                onAddTextCell(tpl.content);
              } else if (tpl.type === 'plain' && onAddPlainCell) {
                onAddPlainCell(tpl.content);
              } else {
                onAddMathCell(tpl.latex);
              }
              setOpenPanel('none');
            }}
          />
        ))}
      </div>
    </>
  );

  return (
    <div className="relative w-full" ref={containerRef}>
      {/* Trigger Toolbar */}
      <div className="flex items-center gap-1.5 w-full">
        <div className="relative flex-1 min-w-0">
          <button
            ref={menuButtonRef}
            type="button"
            id={menuButtonId}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-controls={menuOpen ? menuId : undefined}
            onClick={() => (menuOpen ? closeMenu(false) : openMenu(0))}
            onKeyDown={handleMenuButtonKeyDown}
            title="Add a new cell"
            className={`w-full min-w-0 py-2 px-2.5 touch:min-h-11 border rounded-xl text-text-primary font-medium text-xs flex items-center justify-center gap-1 whitespace-nowrap transition-colors shadow-2xs cursor-pointer ${
              menuOpen ? 'bg-surface-hover border-primary/50' : 'bg-surface hover:bg-surface-hover border-border'
            }`}
          >
            <Plus size={15} className="text-primary shrink-0" />
            <span className="truncate">New cell</span>
            <ChevronDown size={13} className={`shrink-0 text-text-secondary transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
          </button>

          {menuPresence.mounted && (
            <div
              id={menuId}
              role="menu"
              aria-labelledby={menuButtonId}
              onKeyDown={handleMenuKeyDown}
              inert={menuPresence.leaving}
              className={`absolute left-0 z-50 min-w-full w-max bg-surface/95 backdrop-blur-md border border-border p-1 rounded-xl shadow-2xl flex flex-col ${
                dropDirection === 'up' ? 'bottom-full mb-1.5 origin-bottom-left' : 'top-full mt-1.5 origin-top-left'
              } ${menuPresence.leaving ? 'pop pop-zoom pop-closed' : 'pop pop-zoom'}`}
            >
              {menuItems.map((item, index) => (
                <button
                  key={item.key}
                  ref={(el) => { itemRefs.current[index] = el; }}
                  type="button"
                  role="menuitem"
                  tabIndex={index === activeItem ? 0 : -1}
                  title={item.title}
                  onClick={() => chooseItem(item)}
                  onMouseEnter={() => setActiveItem(index)}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 touch:min-h-11 rounded-lg text-xs font-medium text-text-primary text-left whitespace-nowrap hover:bg-surface-hover focus:bg-surface-hover focus:outline-none cursor-pointer"
                >
                  <item.Icon size={14} className={`shrink-0 ${item.iconClass}`} />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          ref={templatesButtonRef}
          type="button"
          aria-expanded={templatesOpen}
          aria-controls={templatesOpen ? templatesId : undefined}
          onClick={() => setOpenPanel(templatesOpen ? 'none' : 'templates')}
          className={`shrink-0 py-2 px-2.5 touch:min-h-11 border rounded-xl font-medium text-xs flex items-center justify-center gap-1 whitespace-nowrap transition-all shadow-2xs cursor-pointer ${
            templatesOpen
              ? 'bg-primary text-on-primary border-primary shadow-md'
              : 'bg-surface hover:bg-primary/10 text-primary border-primary/40 hover:border-primary'
          }`}
          title="Browse mathematical & text templates"
        >
          <Sparkles size={14} className="shrink-0" />
          <span>Templates</span>
        </button>
      </div>

      {/* Templates Flyout */}
      {stacked && (
        <Sheet open={templatesOpen} title="Insert structure template" closeLabel="Close templates" onClose={() => setOpenPanel('none')}>
          <div className="flex flex-col gap-2.5">{templatesBody}</div>
        </Sheet>
      )}
      {!stacked && templatesPresence.mounted && (
        <div
          id={templatesId}
          inert={templatesPresence.leaving}
          role="dialog"
          aria-label="Insert structure template"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              setOpenPanel('none');
              templatesButtonRef.current?.focus();
            }
          }}
          className={`absolute left-0 w-full z-50 bg-surface/95 backdrop-blur-md border border-border p-3 rounded-2xl shadow-2xl flex flex-col gap-2.5 ${
            dropDirection === 'up' ? 'bottom-full mb-2 origin-bottom-right' : 'top-full mt-2 origin-top-right'
          } ${templatesPresence.leaving ? 'pop pop-zoom pop-closed' : 'pop pop-zoom'}`}
        >
          <div className="flex items-center justify-between border-b border-border pb-2">
            <div className="flex items-center gap-1.5 font-serif font-semibold text-sm text-text-primary min-w-0">
              <Sparkles size={14} className="text-primary shrink-0" />
              <span className="truncate">Insert structure template</span>
            </div>
            <button
              type="button"
              aria-label="Close templates"
              onClick={() => setOpenPanel('none')}
              className="p-1 text-text-secondary hover:text-text-primary rounded-lg hover:bg-surface-hover transition-colors cursor-pointer shrink-0"
            >
              <X size={15} />
            </button>
          </div>

          {templatesBody}
        </div>
      )}
    </div>
  );
}

