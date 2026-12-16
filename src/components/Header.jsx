import { Download } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import './Header.css';

export function Header({ theme, onToggleTheme, canInstall = false, onInstall }) {
  return (
    <header className="header">
      <div className="container header__inner">
        <div className="header__brand">
          <span className="wordmark">
            Pe<span className="wordmark__x">x</span>uno
          </span>
          <span className="header__divider" aria-hidden="true" />
          <span className="header__tagline">Image optimization toolkit</span>
        </div>

        <div className="header__actions">
          <p className="privacy">
            <span className="privacy__dot" aria-hidden="true" />
            100% Local Processing
          </p>
          {canInstall && (
            <button type="button" className="btn btn--ghost btn--sm header__install" data-testid="install-app" onClick={onInstall}>
              <Download size={14} aria-hidden="true" />
              Install app
            </button>
          )}
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>
      </div>
    </header>
  );
}
