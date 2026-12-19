import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.js';
import { ThemeSwitcher } from '../theme.js';

export function SiteLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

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
            <NavLink to="/shorten">Shorten</NavLink>
            {user ? (
              <button type="button" className="nav-signout" onClick={handleSignOut}>
                Sign out
              </button>
            ) : (
              <>
                <NavLink to="/login">Sign in</NavLink>
                <NavLink className="btn btn-small" to="/register">
                  Get started
                </NavLink>
              </>
            )}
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
