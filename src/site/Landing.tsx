import { Link } from 'react-router-dom';
import CroissantLogo from '../shared/logos/CroissantLogo';
import MacaronIcon from '../shared/logos/MacaronIcon';
import PetitFourLogo from '../shared/logos/PetitFourLogo';

const tileBase =
  'flex flex-col items-center text-center gap-3 rounded-2xl px-5 py-7 min-h-[230px] transition-colors';

export default function Landing() {
  return (
    <div className="h-screen overflow-y-auto bg-background text-text-primary">
      <main className="mx-auto max-w-4xl px-4 sm:px-8 py-16 sm:py-24">
        <header className="flex items-center gap-4">
          <PetitFourLogo size={52} />
          <div>
            <h1 className="font-serif italic text-5xl sm:text-6xl tracking-tight">Petit Four</h1>
          </div>
        </header>
        <p className="mt-5 font-serif text-xl text-text-secondary">Small apps, freshly made.</p>
        <p className="mt-1 text-sm text-text-secondary">
          A tray of small apps by{' '}
          <a
            href="https://github.com/peter-hunt"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-primary rounded-sm"
          >
            PeterHunt
          </a>
          .
        </p>

        <section aria-label="Apps" className="mt-12 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link
            to="/croissant"
            className={`${tileBase} bg-surface border border-border hover:border-crust hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-primary`}
          >
            <CroissantLogo size={72} />
            <h2 className="font-serif text-2xl">Croissant</h2>
            <p className="text-sm text-text-secondary">A math scratchpad and 2D grapher.</p>
            <span className="mt-auto text-xs font-medium px-2.5 py-1 rounded-md bg-accent/15 text-accent">Fresh from the oven</span>
          </Link>

          <Link to="/macaron" className={`${tileBase} bg-surface border border-border hover:border-crust hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-primary`}>
            <div className="h-[72px] flex items-center">
              <MacaronIcon width={80} />
            </div>
            <h2 className="font-serif text-2xl">Macaron</h2>
            <p className="text-sm text-text-secondary">A to-do list, one macaron at a time.</p>
            <span className="mt-auto text-xs font-medium px-2.5 py-1 rounded-md bg-crust/20 text-primary">Open Macaron</span>
          </Link>

          <div className={`${tileBase} justify-center border-2 border-dashed border-border text-text-secondary`}>
            <span className="text-3xl leading-none" aria-hidden="true">+</span>
            <h2 className="font-serif text-xl">Next bake</h2>
          </div>
        </section>

        <footer className="mt-16 text-xs text-text-secondary">© {new Date().getFullYear()} PeterHunt</footer>
      </main>
    </div>
  );
}
