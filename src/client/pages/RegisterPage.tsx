import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { getErrorMessage, registerUser } from '../api.js';
import { StatusAlert } from '../components/StatusAlert.js';
import type { StatusMessage } from '../components/StatusAlert.js';

export function RegisterPage() {
  const [status, setStatus] = useState<StatusMessage | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    setStatus(null);
    setSubmitting(true);
    try {
      const result = await registerUser({
        firstName: String(form.get('firstName')),
        lastName: String(form.get('lastName')),
        userName: String(form.get('userName')),
        phone: String(form.get('phone')),
        email: String(form.get('email')),
        password: String(form.get('password')),
        confirmPassword: String(form.get('confirmPassword')),
      });
      setStatus({ type: 'success', message: result.msg });
    } catch (error) {
      setStatus({ type: 'error', message: getErrorMessage(error) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="page-shell">
      <section className="card">
        <h1>Create your account</h1>
        <p className="subtitle">Start shortening and sharing links in a few seconds.</p>

        <StatusAlert status={status} />

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="first-name">First name</label>
            <input
              type="text"
              name="firstName"
              id="first-name"
              placeholder="Jane"
              autoComplete="given-name"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="last-name">Last name</label>
            <input
              type="text"
              name="lastName"
              id="last-name"
              placeholder="Doe"
              autoComplete="family-name"
            />
          </div>

          <div className="field">
            <label htmlFor="username">Username</label>
            <input
              type="text"
              name="userName"
              id="username"
              placeholder="janedoe"
              autoComplete="username"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="phone">Phone number</label>
            <input
              type="tel"
              name="phone"
              id="phone"
              placeholder="1234567890"
              autoComplete="tel"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="email-input">Email address</label>
            <input
              type="email"
              name="email"
              id="email-input"
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password-input">Password</label>
            <input
              type="password"
              name="password"
              id="password-input"
              placeholder="At least 8 strong characters"
              minLength={8}
              maxLength={255}
              pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,255}"
              title="At least 8 characters with uppercase, lowercase, a number, and a special character"
              autoComplete="new-password"
              required
            />
            <p className="field-hint">
              Use at least 8 characters with uppercase, lowercase, a number, and a symbol.
            </p>
          </div>

          <div className="field">
            <label htmlFor="confirm-password">Confirm password</label>
            <input
              type="password"
              name="confirmPassword"
              id="confirm-password"
              placeholder="Repeat your password"
              minLength={8}
              maxLength={255}
              pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,255}"
              title="Must match your strong password"
              autoComplete="new-password"
              required
            />
          </div>

          <button type="submit" className="btn btn-block" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="form-footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </section>
    </main>
  );
}
