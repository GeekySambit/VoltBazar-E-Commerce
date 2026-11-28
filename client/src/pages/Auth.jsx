import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { Field, Spinner } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { useTitle } from '../lib/hooks.js';
import { api } from '../lib/api.js';

function AuthForm({ title, action, fields, onSubmit, children }) {
  const [values, setValues] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useTitle(title);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSubmit(values);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };
  return (
    <div className="wrap page auth">
      <form className="panel form" onSubmit={submit}>
        <h1>{title}</h1>
        {fields.map(({ name, label, hint, ...input }) => (
          <Field key={name} label={label} hint={hint}>
            <input name={name} {...input} value={values[name] || ''} onChange={(e) => setValues({ ...values, [name]: e.target.value })} />
          </Field>
        ))}
        {error && <p className="error-text" role="alert">{error}</p>}
        <button className="btn btn-block" disabled={busy}>{busy ? 'Please wait…' : action}</button>
        {children}
      </form>
    </div>
  );
}

const emailField = { name: 'email', label: 'Email', type: 'email', required: true, autoComplete: 'email' };
const newPassword = { name: 'password', label: 'Password', type: 'password', required: true, minLength: 8, autoComplete: 'new-password', hint: 'At least 8 characters' };

// Only paths inside this site are accepted as a return address.
const useReturnPath = () => {
  const from = useLocation().state?.from;
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/';
};

export function Login() {
  const { user, ready, login } = useAuth();
  const { passwordReset } = useStore();
  const from = useReturnPath();
  if (!ready) return <Spinner />;
  if (user) return <Navigate to={from} replace />;
  return (
    <AuthForm key="login" title="Log in" action="Log in" onSubmit={(v) => login('/auth/login', v)} fields={[emailField, { name: 'password', label: 'Password', type: 'password', required: true, autoComplete: 'current-password' }]}>
      {passwordReset && <Link to="/forgot-password">Forgot your password?</Link>}
      <p>New here? <Link to="/register" state={{ from }}>Create an account</Link></p>
    </AuthForm>
  );
}

export function Register() {
  const { user, ready, login } = useAuth();
  const from = useReturnPath();
  if (!ready) return <Spinner />;
  if (user) return <Navigate to={from} replace />;
  return (
    <AuthForm key="register" title="Create account" action="Create account" onSubmit={(v) => login('/auth/register', v)} fields={[
      { name: 'name', label: 'Full name', required: true, minLength: 2, autoComplete: 'name' },
      emailField,
      { name: 'phone', label: 'Mobile number (optional)', type: 'tel', autoComplete: 'tel' },
      newPassword,
    ]}>
      <p>Already have an account? <Link to="/login" state={{ from }}>Log in</Link></p>
    </AuthForm>
  );
}

export function ForgotPassword() {
  const [done, setDone] = useState('');
  return (
    <AuthForm key="forgot" title="Reset password" action="Send reset link" fields={[emailField]} onSubmit={async (v) => {
      const data = await api('/auth/forgot-password', { method: 'POST', body: v });
      setDone(data.message);
    }}>
      {done && <p className="saving" role="status">{done}</p>}
      <Link to="/login">Back to log in</Link>
    </AuthForm>
  );
}

export function ResetPassword() {
  const { token } = useParams();
  const { setUser } = useAuth();
  const navigate = useNavigate();
  return (
    <AuthForm key="reset" title="Choose a new password" action="Save new password" fields={[{ ...newPassword, label: 'New password' }]} onSubmit={async (v) => {
      const data = await api('/auth/reset-password', { method: 'POST', body: { token, password: v.password } });
      setUser(data.user);
      navigate('/', { replace: true });
    }} />
  );
}
