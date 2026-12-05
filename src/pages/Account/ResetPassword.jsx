
import { useState } from 'react';
import { resetPassword } from '../../AppContext.jsx';
import './ResetPassword.css';

export default function ResetPassword({
  token,
  onBack,
  onLogin,
  onRequestNewLink
}) {
  // Retrieve the token from the password reset link
  const resetToken =
    token ||
    new URLSearchParams(window.location.search)
      .get('token') ||
    '';

  // Validate the reset token format
  const hasValidToken =
    /^[a-f0-9]{64}$/.test(resetToken) &&
    resetToken.length === 64;

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [expired, setExpired] = useState(!hasValidToken);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  // Submit the new password to the backend
  async function handleSubmit(event) {
    event.preventDefault();

    // Prevent repeated submissions
    if (loading) return;

    setErrors({});
    setMessage('');

    // Reject missing or malformed reset tokens
    if (!hasValidToken) {
      setExpired(true);
      return;
    }

    const newErrors = {};

    // Validate the new password
    if (!password) {
      newErrors.password = 'New password is required.';

    } else if (
      password.length < 8 ||
      !/[a-zA-Z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      newErrors.password =
        'Use at least 8 characters, with a letter and a number.';

    } else if (
      new TextEncoder().encode(password).length > 72
    ) {
      newErrors.password = 'Password exceeds 72 bytes.';
    }

    // Validate password confirmation
    if (!confirmPassword) {
      newErrors.confirmPassword =
        'Please confirm your password.';

    } else if (password !== confirmPassword) {
      newErrors.confirmPassword = "Passwords don't match.";
    }

    // Stop submission if validation fails
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setLoading(true);

    try {
      // Reset the password through the real backend
      await resetPassword(
        resetToken,
        password,
        confirmPassword
      );

      setSuccess(true);

      setPassword('');
      setConfirmPassword('');

    } catch (error) {

      // Handle expired, invalid or consumed tokens
      if (
        error.status === 400 &&
        error.errors?.token
      ) {
        setExpired(true);

      // Handle backend field-level validation
      } else if (
        error.status === 400 &&
        error.errors
      ) {
        const backendErrors = {};

        for (const field of [
          'password',
          'confirmPassword'
        ]) {
          if (typeof error.errors[field] === 'string') {
            backendErrors[field] = error.errors[field];
          }
        }

        setErrors(backendErrors);

        if (Object.keys(backendErrors).length === 0) {
          setMessage(
            error.message || 'Please check your details.'
          );
        }

      // Handle rate limiting
      } else if (error.status === 429) {
        setMessage(
          'Too many password reset attempts. Please try again later.'
        );

      // Handle connection failures
      } else if (error.status === 0) {
        setMessage(
          'Unable to connect to the server. Please try again.'
        );

      // Handle unexpected server errors
      } else if (error.status >= 500) {
        setMessage(
          'The server is temporarily unavailable. Please try again.'
        );

      } else {
        setMessage(
          error.message || 'Unable to reset password.'
        );
      }

      // Clear passwords after an unsuccessful API request
      setPassword('');
      setConfirmPassword('');

    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="omnia-reset-page">
      <div className="omnia-reset-container">

        {/* Back button */}
        <button
          type="button"
          className="omnia-reset-back"
          onClick={onBack}
          disabled={loading}
        >
          <span aria-hidden="true">‹</span>
          Back
        </button>

        {success ? (

          /* Successful password reset */
          <section
            className="omnia-reset-result"
            role="status"
          >
            <div
              className="omnia-reset-success-icon"
              aria-hidden="true"
            >
              ✓
            </div>

            <h1>Password updated!</h1>

            <p>
              Your password has been reset successfully.
              You can now log in with your new password.
            </p>

            <button
              type="button"
              className="omnia-reset-submit"
              onClick={onLogin}
            >
              Back to Log in
            </button>
          </section>

        ) : expired || !hasValidToken ? (

          /* Invalid or expired reset link */
          <section className="omnia-reset-result">
            <h1>Set a new password</h1>

            <div
              className="omnia-reset-expired"
              role="alert"
            >
              <span
                className="omnia-reset-alert-icon"
                aria-hidden="true"
              >
                !
              </span>

              <div>
                <strong>This link has expired</strong>

                <p>
                  Reset links last 30 minutes and work once.
                </p>
              </div>
            </div>

            <button
              type="button"
              className="omnia-reset-outline"
              onClick={onRequestNewLink}
            >
              Request a new link
            </button>
          </section>

        ) : (

          /* Password reset form */
          <>
            <h1 className="omnia-reset-title">
              Set a new password
            </h1>

            <p className="omnia-reset-subtitle">
              Choose a password you haven't used before.
            </p>

            <form onSubmit={handleSubmit} noValidate>

              {/* New password */}
              <div className="omnia-reset-field">
                <label htmlFor="reset-password">
                  New password
                </label>

                <input
                  id="reset-password"
                  type="password"
                  placeholder="••••••••"
                  autoComplete="new-password"
                  value={password}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={
                    errors.password
                      ? 'reset-password-help reset-password-error'
                      : 'reset-password-help'
                  }
                  disabled={loading}
                  required
                  onChange={(event) => {
                    setPassword(event.target.value);

                    setErrors((prev) => ({
                      ...prev,
                      password: '',
                      confirmPassword: ''
                    }));

                    setMessage('');
                  }}
                />

                <p
                  id="reset-password-help"
                  className="omnia-reset-help"
                >
                  At least 8 characters, with a letter and a number
                </p>

                {errors.password && (
                  <p
                    id="reset-password-error"
                    className="omnia-reset-error"
                    role="alert"
                  >
                    {errors.password}
                  </p>
                )}
              </div>

              {/* Confirm new password */}
              <div className="omnia-reset-field">
                <label htmlFor="reset-confirm">
                  Confirm new password
                </label>

                <input
                  id="reset-confirm"
                  type="password"
                  placeholder="••••••••"
                  autoComplete="new-password"
                  value={confirmPassword}
                  aria-invalid={
                    Boolean(errors.confirmPassword)
                  }
                  aria-describedby={
                    errors.confirmPassword
                      ? 'reset-confirm-error'
                      : undefined
                  }
                  disabled={loading}
                  required
                  onChange={(event) => {
                    setConfirmPassword(event.target.value);

                    setErrors((prev) => ({
                      ...prev,
                      confirmPassword: ''
                    }));

                    setMessage('');
                  }}
                />

                {errors.confirmPassword && (
                  <p
                    id="reset-confirm-error"
                    className="omnia-reset-error"
                    role="alert"
                  >
                    {errors.confirmPassword}
                  </p>
                )}
              </div>

              {/* General error message */}
              {message && (
                <p
                  className="omnia-reset-error"
                  role="alert"
                >
                  {message}
                </p>
              )}

              {/* Submit button */}
              <button
                type="submit"
                className="omnia-reset-submit"
                disabled={loading}
              >
                {loading ? 'Saving...' : 'Save password'}
              </button>

            </form>
          </>
        )}

      </div>
    </main>
  );
}
