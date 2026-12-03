import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { getSessionUser, login } from '../api/auth/auth';
import { TextField } from '../components/ui/FormField';
import { errorMessage } from '../lib/errorMessage';
import { logo } from '../assets/global_image/global';

/** Sign-in form. The access token is kept in memory only (see api/auth/auth.ts). */
export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const from = (location.state as { from?: string } | null)?.from ?? '/';

  const mutation = useMutation({
    mutationFn: () => login({ username: username.trim(), password }),
    onSuccess: () => {
      setPassword('');
      navigate(from, { replace: true });
    },
  });

  if (getSessionUser()) {
    return <Navigate to="/" replace />;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate();
  }

  return (
    <div className="login-page">
      <div className="card login-card">
        <div className="login-card__brand">
          <img src={logo} alt="MedCare CRM logo" className="login-card__logo" />
        </div>
        <h2 className="login-card__title">MedCare CRM</h2>
        <p className="login-card__sub muted">Sign in to continue.</p>

        <form onSubmit={handleSubmit} noValidate>
          <TextField
            label="Username"
            name="username"
            autoComplete="username"
            value={username}
            onChange={setUsername}
            required
          />
          <TextField
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
            required
          />
          {mutation.isError && (
            <p className="mc-form-error" role="alert">
              {errorMessage(mutation.error)}
            </p>
          )}
          <button
            type="submit"
            className="btn btn--primary btn--block"
            disabled={mutation.isPending || username.trim() === '' || password === ''}
            style={{ marginTop: 18 }}
          >
            {mutation.isPending ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
