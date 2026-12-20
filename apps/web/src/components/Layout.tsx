import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Shield } from 'lucide-react';

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-ink text-text flex flex-col">
      <header className="border-b border-line bg-panel/80 backdrop-blur sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 font-display font-semibold tracking-tight">
            <Shield className="w-5 h-5 text-primary" />
            <span>SealedTime</span>
          </Link>
          <nav className="flex items-center gap-4 text-sm text-muted">
            <Link to="/app" className="hover:text-text transition-colors">
              App
            </Link>
            <Link to="/security" className="hover:text-text transition-colors">
              Security
            </Link>
            <Link to="/auth" className="hover:text-text transition-colors">
              Sign In
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8">{children}</main>
    </div>
  );
}
