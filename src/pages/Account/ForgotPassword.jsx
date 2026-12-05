
import { useState } from 'react';
import { requestPasswordReset } from '../../AppContext.jsx';
import './ForgotPassword.css';

export default function ForgotPassword({ onBack }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  // Request a password reset through the backend
  async function handleResetRequest(event) {
    event.preventDefault();

    // Prevent repeated submissions
    if (loading) return;

    setError('');
    setSuccess(false);

    const cleanEmail = email.trim().toLowerCase();

    // Validate required email
    if (!cleanEmail) {
      setError('Email address is required.');
      return;
    }

    // Validate email format
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);

    try {
      // Request a password reset through the backend
      await requestPasswordReset(cleanEmail);

      // Display the same confirmation for all valid emails
      setSuccess(true);

    } catch (error) {

      // Handle backend validation errors
      if (error.status === 400) {
        setError(
          error.errors?.email ||
          error.message ||
          'Please enter a valid email address.'
        );

      // Handle rate limiting
      } else if (error.status === 429) {
        setError(
          'Too many password reset requests. Please try again later.'
        );

      // Handle connection failures
      } else if (error.status === 0) {
        setError(
          'Unable to connect to the server. Please try again.'
        );

      // Handle unexpected server errors
      } else if (error.status >= 500) {
        setError(
          'The server is temporarily unavailable. Please try again.'
        );

      } else {
        setError(
          error.message ||
          'Unable to request password reset.'
        );
      }

    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="omnia-forgot-page">
      <div className="omnia-forgot-container">

        {/* Back button */}
        <button
          type="button"
          className="omnia-forgot-back"
          onClick={onBack}
          disabled={loading}
        >
          <span aria-hidden="true">‹</span>
          Back
        </button>

        {/* Email icon */}
        <div
          className="omnia-forgot-icon"
          aria-hidden="true"
        >
          <svg
            width="34"
            height="34"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect
              x="3"
              y="5"
              width="18"
              height="14"
              rx="2"
            />
            <path d="m3 7 9 7 9-7" />
          </svg>
        </div>

        <h1 className="omnia-forgot-title">
          Reset your password
        </h1>

        <p className="omnia-forgot-subtitle">
          Enter the email you signed up with and
          we’ll send you a reset link.
        </p>

        <form onSubmit={handleResetRequest} noValidate>

          <label htmlFor="forgot-email">
            Email address
          </label>

          <input
            id="forgot-email"
            type="email"
            placeholder="elham@gmail.com"
            autoComplete="email"
            value={email}
            aria-invalid={Boolean(error)}
            aria-describedby={
              error
                ? 'forgot-email-error'
                : undefined
            }
            disabled={loading}
            required
            onChange={(event) => {
              setEmail(event.target.value);
              setError('');
              setSuccess(false);
            }}
          />

          {/* Error message */}
          {error && (
            <p
              id="forgot-email-error"
              className="omnia-forgot-error"
              role="alert"
            >
              {error}
            </p>
          )}

          {/* Request reset button */}
          <button
            type="submit"
            className="omnia-forgot-submit"
            disabled={loading}
          >
            {loading
              ? 'Sending...'
              : 'Send reset link'}
          </button>

        </form>

        {/* Neutral confirmation message */}
        {success && (
          <div
            className="omnia-forgot-success"
            role="status"
          >
            <span
              className="omnia-forgot-check"
              aria-hidden="true"
            >
              ✓
            </span>

            <div>
              <strong>Check your email</strong>

              <p>
                If an account exists with this email,
                a password reset link will be sent.
                The link expires in 30 minutes.
              </p>
            </div>
          </div>
        )}

      </div>
    </main>
  );
}
