import { Field } from './ui.jsx';
import { useStore } from '../context/StoreContext.jsx';

export const emptyAddress = (user) => ({ fullName: user?.name || '', phone: user?.phone || '', line1: '', line2: '', city: '', state: '', pincode: '' });

export default function AddressFields({ value, onChange }) {
  const { states } = useStore();
  const bind = (key) => ({ value: value[key] || '', onChange: (e) => onChange({ ...value, [key]: e.target.value }) });
  return (
    <div className="form-grid">
      <Field label="Full name"><input {...bind('fullName')} required minLength={2} maxLength={80} autoComplete="name" /></Field>
      <Field label="Mobile number"><input {...bind('phone')} required type="tel" maxLength={16} autoComplete="tel" placeholder="10-digit number" /></Field>
      <Field label="House number and street" wide><input {...bind('line1')} required minLength={5} maxLength={150} autoComplete="address-line1" /></Field>
      <Field label="Area or landmark (optional)" wide><input {...bind('line2')} maxLength={150} autoComplete="address-line2" /></Field>
      <Field label="City"><input {...bind('city')} required minLength={2} maxLength={60} autoComplete="address-level2" /></Field>
      <Field label="State">
        <select {...bind('state')} required autoComplete="address-level1">
          <option value="">Choose a state</option>
          {states.map((s) => <option key={s}>{s}</option>)}
        </select>
      </Field>
      <Field label="PIN code"><input {...bind('pincode')} required inputMode="numeric" pattern="[1-9][0-9]{5}" title="6-digit PIN code" maxLength={6} autoComplete="postal-code" /></Field>
    </div>
  );
}

export function AddressText({ address }) {
  return (
    <address>
      <b>{address.fullName}</b><br />
      {address.line1}{address.line2 ? `, ${address.line2}` : ''}<br />
      {address.city}, {address.state} {address.pincode}<br />
      Mobile: {address.phone}
    </address>
  );
}
