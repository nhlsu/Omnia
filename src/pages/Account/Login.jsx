
import { useState } from 'react';
import { loginUser } from '../../AppContext.jsx';
import './Login.css';

function GiftIcon({ size = 24 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M5 12v9h14v-9M12 8v13" />
      <path d="M12 8H8a3 3 0 1 1 3-3l1 3Z" />
      <path d="M12 8h4a3 3 0 1 0-3-3l-1 3Z" />
    </svg>
  );
}

export default function Login({
  onLoggedIn,
  onForgotPassword,
  onCreateAccount
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [errorField, setErrorField] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin(event) {
    event.preventDefault();

    // Prevent repeated submissions
    if (loading) return;

    setError('');
    setErrorField('');
    setSuccess('');

    const cleanEmail = email.trim().toLowerCase();

    // Validate required fields
    if (!cleanEmail || !password) {
      setError('Please enter your email and password.');
      setErrorField(!cleanEmail ? 'email' : 'password');
      return;
    }

    // Validate email format
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      setErrorField('email');
      return;
    }

    // Respect the backend bcrypt password length limit
    if (new TextEncoder().encode(password).length > 72) {
      setError('Password exceeds 72 bytes.');
      setErrorField('password');
      return;
    }

    setLoading(true);

    try {
      // Authenticate using the real backend
      const user = await loginUser(
        cleanEmail,
        password
      );

      setSuccess('Logged in successfully!');
      setPassword('');

      // Navigate according to the authenticated role
      if (onLoggedIn) {
        onLoggedIn(user);
      }

    } catch (err) {

      // Handle backend field-level validation
      if (err.status === 400) {
        if (err.errors?.email) {
          setError(err.errors.email);
          setErrorField('email');

        } else if (err.errors?.password) {
          setError(err.errors.password);
          setErrorField('password');

        } else {
          setError(
            err.message || 'Please check your details.'
          );
        }

      // Handle incorrect credentials
      } else if (err.status === 401) {
        setError('Email or password is incorrect.');
        setErrorField('password');

      // Handle suspended accounts
      } else if (err.status === 403) {
        setError('Your account is suspended. Contact support.');

      // Handle account lockout
      } else if (err.status === 423) {
        setError('Account locked. Try again after 15 minutes.');

      // Handle API rate limiting
      } else if (err.status === 429) {
        setError('Too many login requests. Please try again later.');

      // Handle network failures
      } else if (err.status === 0) {
        setError('Unable to connect to the server. Please try again.');

      // Handle server errors
      } else if (err.status >= 500) {
        setError(
          'The server is temporarily unavailable. Please try again.'
        );

      } else {
        setError(err.message || 'Unable to log in.');
      }

      // Preserve email but clear the password after failure
      setPassword('');

    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="omnia-login-page">
      <div className="omnia-login-container">

        <div className="omnia-login-brand">
          <GiftIcon size={24} />
          <span>omnia</span>
        </div>

        <section className="omnia-login-banner">
          <div className="omnia-login-banner-top">
            <h1>A little wish.<br />A lot of joy.</h1>
            <GiftIcon size={30} />
          </div>
          <p>Good gifts begin with you.</p>
        </section>

        <section className="omnia-login-content">
          <h2>Welcome back</h2>

          <p className="omnia-login-subtitle">
            Log in to collect and share your wishes.
          </p>

          {error && (
            <div
              id="login-error"
              className="omnia-login-alert"
              role="alert"
            >
              <span className="omnia-login-alert-icon">!</span>

              <div>
                <strong>{error}</strong>

                <p>
                  {error.includes('locked')
                    ? 'Please try again after 15 minutes.'
                    : error.includes('suspended')
                      ? 'Please contact support.'
                      : error.includes('Too many')
                        ? 'Wait before submitting another login request.'
                        : error.includes('connect') ||
                          error.includes('server')
                          ? 'Please try again shortly.'
                          : 'Check your details and try again.'}
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleLogin} noValidate>

            <label htmlFor="login-email">
              Email address
            </label>

            <input
              id="login-email"
              type="email"
              placeholder="elham@gmail.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              aria-invalid={errorField === 'email'}
              aria-describedby={
                errorField === 'email'
                  ? 'login-error'
                  : undefined
              }
              disabled={loading}
              required
            />

            <label htmlFor="login-password">
              Password
            </label>

            <input
              id="login-password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              aria-invalid={errorField === 'password'}
              aria-describedby={
                errorField === 'password'
                  ? 'login-error'
                  : undefined
              }
              disabled={loading}
              required
            />

            <button
              type="button"
              className="omnia-login-forgot"
              onClick={onForgotPassword}
              disabled={loading}
            >
              Forgot password?
            </button>

            {success && (
              <p
                className="omnia-login-success"
                role="status"
              >
                {success}
              </p>
            )}

            <button
              type="submit"
              className="omnia-login-submit"
              disabled={loading}
            >
              {loading ? 'Logging in...' : 'Log in'}
            </button>
          </form>

          <button
            type="button"
            className="omnia-login-signup"
            onClick={onCreateAccount}
            disabled={loading}
          >
            New here? Create an account
          </button>
        </section>
      </div>
    </main>
  );
}
