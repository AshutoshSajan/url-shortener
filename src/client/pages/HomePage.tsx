import { Link } from 'react-router-dom';

export function HomePage() {
  return (
    <main className="hero">
      <span className="eyebrow">Fast · Simple · Reliable</span>
      <h1>
        Short links,
        <br />
        <span className="gradient-text">made simple.</span>
      </h1>
      <p>
        Turn long URLs into clean, shareable slugs in seconds with a lightweight
        React, TypeScript and Express app.
      </p>
      <div className="hero-actions">
        <Link className="btn" to="/shorten">
          Shorten a URL
        </Link>
        <Link className="btn btn-ghost" to="/register">
          Create account
        </Link>
      </div>
    </main>
  );
}
