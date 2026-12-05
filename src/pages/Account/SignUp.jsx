
import { useState } from 'react';
import { registerUser } from '../../AppContext.jsx';
import './SignUp.css';

export default function SignUp({ onRegistered, onLogin }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  // Validate registration fields
  function validateForm() {
    const newErrors = {};

    if (!name.trim()) {
      newErrors.name = 'Full name is required.';
    }

    if (!email.trim()) {
      newErrors.email = 'Email address is required.';

    } else if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      newErrors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      newErrors.password = 'Password is required.';

    } else if (
      password.length < 8 ||
      !/[a-zA-Z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      newErrors.password =
        'Use at least 8 characters with a letter and a number.';

    } else if (
      new TextEncoder().encode(password).length > 72
    ) {
      newErrors.password = 'Password exceeds 72 bytes.';
    }

    if (!confirmPassword) {
      newErrors.confirmPassword =
        'Please confirm your password.';

    } else if (password !== confirmPassword) {
      newErrors.confirmPassword = "Passwords don't match.";
    }

    return newErrors;
  }

  // Clear the corresponding error when a field changes
  function clearError(field) {
    setErrors((previous) => ({
      ...previous,
      [field]: ''
    }));

    setMessage('');
  }

  // Register an account using the backend
  async function handleSignUp(event) {
    event.preventDefault();

    // Prevent repeated submissions
    if (loading) return;

    setMessage('');

    // Validate the form before contacting the backend
    const formErrors = validateForm();

    setErrors(formErrors);

    if (Object.keys(formErrors).length > 0) {
      return;
    }

    setLoading(true);

    try {
      // Register using the real backend
      const user = await registerUser({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        confirmPassword
      });

      setMessage('Account created successfully!');

      setPassword('');
      setConfirmPassword('');

      // Registration automatically authenticates the user
      if (onRegistered) {
        onRegistered(user);
      }

    } catch (error) {

      // Handle duplicate email addresses
      if (error.status === 409) {
        setErrors({
          email:
            'This email is already registered. Log in instead?'
        });

      // Handle backend field-level validation errors
      } else if (
        error.status === 400 &&
        error.errors
      ) {
        const backendErrors = {};

        const allowedFields = [
          'name',
          'email',
          'password',
          'confirmPassword'
        ];

        for (const field of allowedFields) {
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

      // Handle registration rate limiting
      } else if (error.status === 429) {
        setMessage(
          'Too many registration requests. Please try again later.'
        );

      // Handle network failures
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
          error.message || 'Unable to create account.'
        );
      }

      // Keep name and email, but clear passwords
      setPassword('');
      setConfirmPassword('');

    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="omnia-signup-page">
      <div className="omnia-signup-container">

        <div className="omnia-signup-brand">
          <svg
            width="25"
            height="25"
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
          <span>omnia</span>
        </div>

        <h1 className="omnia-signup-title">
          Create your account
        </h1>

        <p className="omnia-signup-subtitle">
          Make a wishlist and share it in minutes.
        </p>

        <form onSubmit={handleSignUp} noValidate>

          {/* Full name */}
          <div className="omnia-signup-field">
            <label htmlFor="signup-name">
              Full name
            </label>

            <input
              id="signup-name"
              type="text"
              value={name}
              placeholder="Elham Moafa"
              autoComplete="name"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={
                errors.name
                  ? 'signup-name-error'
                  : undefined
              }
              disabled={loading}
              required
              onChange={(event) => {
                setName(event.target.value);
                clearError('name');
              }}
            />

            {errors.name && (
              <p
                id="signup-name-error"
                className="omnia-signup-error"
                role="alert"
              >
                {errors.name}
              </p>
            )}
          </div>

          {/* Email address */}
          <div className="omnia-signup-field">
            <label htmlFor="signup-email">
              Email address
            </label>

            <input
              id="signup-email"
              type="email"
              value={email}
              placeholder="elham@gmail.com"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={
                errors.email
                  ? 'signup-email-error'
                  : undefined
              }
              disabled={loading}
              required
              onChange={(event) => {
                setEmail(event.target.value);
                clearError('email');
              }}
            />

            {errors.email && (
              <p
                id="signup-email-error"
                className="omnia-signup-error"
                role="alert"
              >
                {errors.email}
              </p>
            )}
          </div>

          {/* Password */}
          <div className="omnia-signup-field">
            <label htmlFor="signup-password">
              Password
            </label>

            <input
              id="signup-password"
              type="password"
              value={password}
              placeholder="••••••••"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password
                  ? 'signup-password-help signup-password-error'
                  : 'signup-password-help'
              }
              disabled={loading}
              required
              onChange={(event) => {
                setPassword(event.target.value);
                clearError('password');
                clearError('confirmPassword');
              }}
            />

            <p
              id="signup-password-help"
              className="omnia-signup-help"
            >
              At least 8 characters, with a letter and a number
            </p>

            {errors.password && (
              <p
                id="signup-password-error"
                className="omnia-signup-error"
                role="alert"
              >
                {errors.password}
              </p>
            )}
          </div>

          {/* Confirm password */}
          <div className="omnia-signup-field">
            <label htmlFor="signup-confirm">
              Confirm password
            </label>

            <input
              id="signup-confirm"
              type="password"
              value={confirmPassword}
              placeholder="••••••••"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={
                errors.confirmPassword
                  ? 'signup-confirm-error'
                  : undefined
              }
              disabled={loading}
              required
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                clearError('confirmPassword');
              }}
            />

            {errors.confirmPassword && (
              <p
                id="signup-confirm-error"
                className="omnia-signup-error"
                role="alert"
              >
                {errors.confirmPassword}
              </p>
            )}
          </div>

          {/* General success or error message */}
          {message && (
            <p
              className="omnia-signup-message"
              role="status"
            >
              {message}
            </p>
          )}

          {/* Registration button */}
          <button
            type="submit"
            className="omnia-signup-submit"
            disabled={loading}
          >
            {loading
              ? 'Creating account...'
              : 'Create account'}
          </button>
        </form>

        <button
          type="button"
          className="omnia-signup-login"
          onClick={onLogin}
          disabled={loading}
        >
          Already have an account? Log in
        </button>

      </div>
    </main>
  );
}
