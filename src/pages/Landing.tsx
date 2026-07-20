import { Link } from 'react-router-dom';

export default function Landing() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background text-text-primary px-4">
      <div className="max-w-3xl text-center space-y-8">
        <h1 className="text-6xl md:text-8xl font-bold tracking-tighter">
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">
            Manifold
          </span>
        </h1>
        <p className="text-xl md:text-2xl text-text-secondary font-light">
          The next-generation interactive mathematical sandbox.
          Explore algebra, geometry, set theory, and custom logic in one unified workspace.
        </p>

        <div className="pt-8">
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
