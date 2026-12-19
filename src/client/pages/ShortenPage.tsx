import { useState } from 'react';
import type { FormEvent } from 'react';
import { createShortUrl, getErrorMessage } from '../api.js';
import { StatusAlert } from '../components/StatusAlert.js';
import type { StatusMessage } from '../components/StatusAlert.js';

export function ShortenPage() {
  const [status, setStatus] = useState<StatusMessage | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    const slug = String(form.get('slug') || '').trim();

    setStatus(null);
    setSubmitting(true);
    try {
      const result = await createShortUrl({
        url: String(form.get('url')),
        ...(slug ? { slug } : {}),
      });
      setStatus({
        type: 'success',
        message: result.msg,
        link: {
          href: `/${result.url.slug}`,
          label: `/${result.url.slug}`,
        },
      });
    } catch (error) {
      setStatus({ type: 'error', message: getErrorMessage(error) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="page-shell">
      <section className="card">
        <h1>Shorten a URL</h1>
        <p className="subtitle">Paste a secure https link and add an optional custom slug.</p>

        <StatusAlert status={status} />

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="url-input">Destination URL</label>
            <input
              type="url"
              name="url"
              id="url-input"
              placeholder="https://example.com/a/very/long/link"
              autoComplete="url"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={2048}
              required
            />
            <p className="field-hint">Only secure https:// links are supported.</p>
          </div>

          <div className="field">
            <label htmlFor="slug-input">Custom slug (optional)</label>
            <input
              type="text"
              name="slug"
              id="slug-input"
              placeholder="my-link"
              pattern="[A-Za-z0-9_-]+"
              title="Use letters, numbers, hyphens, or underscores"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={64}
            />
            <p className="field-hint">
              Leave blank to generate a random slug. Letters, numbers, hyphens, and underscores
              only.
            </p>
          </div>

          <button type="submit" className="btn btn-block" disabled={submitting}>
            {submitting ? 'Creating...' : 'Create short link'}
          </button>
        </form>
      </section>
    </main>
  );
}
