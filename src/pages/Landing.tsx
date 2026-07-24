import { Link } from 'react-router-dom';
import ManifoldLogo from '../components/ManifoldLogo';

export default function Landing() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background text-text-primary px-4">
      <div className="max-w-3xl text-center space-y-8 flex flex-col items-center">
        <div className="mb-2 transition-transform duration-500 hover:scale-105">
          <ManifoldLogo size={180} />
        </div>
        <h1 className="text-6xl md:text-8xl font-bold tracking-tighter">
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-purple-400 to-accent">
            Manifold
          </span>
        </h1>
        <p className="text-xl md:text-2xl text-text-secondary font-light max-w-2xl">
          The next-generation interactive mathematical sandbox.
          Explore algebra, geometry, set theory, and custom logic in one unified workspace.
        </p>

        <div className="pt-4">
          <Link
            to="/manifold"
            className="inline-flex items-center justify-center px-8 py-4 text-lg font-medium text-white bg-primary hover:bg-primary-hover rounded-xl transition-all shadow-lg hover:shadow-primary/25 hover:-translate-y-1"
          >
            Launch Sandbox
          </Link>
        </div>
      </div>

      {/* Decorative background blur */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/10 rounded-full blur-[120px] pointer-events-none -z-10" />
    </div>
  );
}
