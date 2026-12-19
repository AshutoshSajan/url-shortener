import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getErrorMessage, loginUser } from '../api.js';
import { useAuth } from '../auth.js';
import { PasswordInput } from '../components/PasswordInput.js';
import { StatusAlert } from '../components/StatusAlert.js';
import type { StatusMessage } from '../components/StatusAlert.js';

export function LoginPage() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const [status, setStatus] = useState<StatusMessage | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    setStatus(null);
    setSubmitting(true);
    try {
      const result = await loginUser({
        email: String(form.get('email')),
        password: String(form.get('password')),
      });
      setUser(result.user);
      navigate('/shorten');
    } catch (error) {
      setStatus({ type: 'error', message: getErrorMessage(error) });
      setSubmitting(false);
    }
  };

  return (
    <main className="page-shell">
      <section className="card">
        <h1>Welcome back</h1>
        <p className="subtitle">Sign in to manage your shortened links.</p>

        <StatusAlert status={status} />

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="email-input">Email address</label>
            <input
              type="email"
              name="email"
              id="email-input"
              placeholder="you@example.com"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
            />
          </div>

          <PasswordInput
            id="password-input"
            label="Password"
            name="password"
            placeholder="Enter your password"
            autoComplete="current-password"
            required
          />

          <button type="submit" className="btn btn-block" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="form-footer">
          Don&apos;t have an account? <Link to="/register">Create one</Link>
        </p>
      </section>
    </main>
  );
}
