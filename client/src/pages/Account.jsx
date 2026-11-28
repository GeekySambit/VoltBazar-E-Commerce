import { useState } from 'react';
import AddressFields, { AddressText, emptyAddress } from '../components/AddressFields.jsx';
import { Field } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useTitle } from '../lib/hooks.js';
import { api } from '../lib/api.js';

export default function Account() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState({ name: user.name, phone: user.phone });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [editing, setEditing] = useState(null);
  useTitle('Account settings');

  const send = async (path, method, body, message) => {
    try {
      const data = await api(path, { method, body });
      if (data.user) setUser(data.user);
      toast(message);
      return true;
    } catch (error) {
      toast(error.message, 'error');
      return false;
    }
  };

  return (
    <div className="wrap page narrow">
      <h1>Account settings</h1>
      <form className="panel form" onSubmit={(e) => { e.preventDefault(); send('/account/profile', 'PUT', profile, 'Profile saved.'); }}>
        <h2>Your details</h2>
        <p className="muted">Email: {user.email}</p>
        <div className="form-grid">
          <Field label="Name"><input required minLength={2} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></Field>
          <Field label="Mobile number"><input type="tel" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></Field>
        </div>
        <button className="btn">Save profile</button>
      </form>

      <section className="panel">
        <h2>Saved addresses</h2>
        {user.addresses.length === 0 && !editing && <p className="muted">No saved addresses.</p>}
        <div className="address-grid">
          {user.addresses.map((a) => (
            <div className="option" key={a._id}>
              <AddressText address={a} />
              <div className="line-actions">
                <button className="link" onClick={() => setEditing({ ...a })}>Edit</button>
                <button className="link" onClick={() => window.confirm('Delete this address?') && send(`/account/addresses/${a._id}`, 'DELETE', undefined, 'Address deleted.')}>Delete</button>
              </div>
            </div>
          ))}
        </div>
        {editing ? (
          <form className="form" onSubmit={async (e) => {
            e.preventDefault();
            const ok = await send(editing._id ? `/account/addresses/${editing._id}` : '/account/addresses', editing._id ? 'PUT' : 'POST', editing, 'Address saved.');
            if (ok) setEditing(null);
          }}>
            <AddressFields value={editing} onChange={setEditing} />
            <div className="actions"><button className="btn">Save address</button><button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Close</button></div>
          </form>
        ) : <button className="btn btn-outline" onClick={() => setEditing(emptyAddress(user))}>Add address</button>}
      </section>

      <form className="panel form" onSubmit={async (e) => {
        e.preventDefault();
        if (await send('/account/password', 'PUT', passwords, 'Password changed.')) setPasswords({ currentPassword: '', newPassword: '' });
      }}>
        <h2>Change password</h2>
        <div className="form-grid">
          <Field label="Current password"><input type="password" required autoComplete="current-password" value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} /></Field>
          <Field label="New password" hint="At least 8 characters"><input type="password" required minLength={8} autoComplete="new-password" value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} /></Field>
        </div>
        <button className="btn">Change password</button>
      </form>
    </div>
  );
}
