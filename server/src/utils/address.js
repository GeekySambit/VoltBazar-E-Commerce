import { STATES } from '../constants.js';
import { fail, str, phone } from './validate.js';

export function parseAddress(body = {}) {
  const address = {
    fullName: str(body.fullName, 'Full name', { min: 2, max: 80 }),
    phone: phone(body.phone),
    line1: str(body.line1, 'House number and street', { min: 5, max: 150 }),
    line2: str(body.line2, 'Area or landmark', { optional: true, max: 150 }),
    city: str(body.city, 'City', { min: 2, max: 60 }),
    state: str(body.state, 'State', { max: 60 }),
    pincode: str(body.pincode, 'PIN code', { max: 6 }),
  };
  if (!STATES.includes(address.state)) fail(400, 'Choose a state from the list.');
  if (!/^[1-9]\d{5}$/.test(address.pincode)) fail(400, 'Enter a valid 6-digit PIN code.');
  return address;
}
