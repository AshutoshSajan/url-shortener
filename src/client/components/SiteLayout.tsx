import { Link, Outlet } from 'react-router-dom';
import { ThemeSwitcher } from '../theme.js';

export function SiteLayout() {
  return (
    <>
      <header className="site-header">
        <Link className="brand" to="/" aria-label="URL Shortener home">
          <span className="brand-mark" aria-hidden="true">
            ↗
          </span>
          <span>URL Shortener</span>
        </Link>

        <div className="header-actions">
          <nav className="nav" aria-label="Primary navigation">
            <Link to="/shorten">Shorten</Link>
            <Link to="/login">Sign in</Link>
            <Link className="btn btn-small" to="/register">
              Get started
            </Link>
          </nav>

          <ThemeSwitcher />
        </div>
      </header>

      <Outlet />

      <footer className="site-footer">
        <span>Built with React, TypeScript, Express &amp; Sequelize</span>
        <span className="footer-sep" aria-hidden="true">
          ·
        </span>
        <span>Fast, secure link shortening.</span>
      </footer>
    </>
  );
}
