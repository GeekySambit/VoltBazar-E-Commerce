import mongoose from 'mongoose';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const fail = (status, message) => {
  throw new HttpError(status, message);
};

export function str(value, label, { min = 1, max = 200, optional = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (optional || min === 0) return '';
    fail(400, `${label} is required.`);
  }
  if (typeof value !== 'string') fail(400, `${label} must be text.`);
  const out = value.trim();
  if (out.length < min) fail(400, min === 1 ? `${label} is required.` : `${label} must be at least ${min} characters.`);
  if (out.length > max) fail(400, `${label} must be ${max} characters or fewer.`);
  return out;
}

export function int(value, label, { min = 0, max = 1e9 } = {}) {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (!Number.isInteger(n) || n < min || n > max) fail(400, `${label} must be a whole number from ${min} to ${max}.`);
  return n;
}

export function email(value) {
  const out = str(value, 'Email', { max: 160 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out)) fail(400, 'Enter a valid email address.');
  return out;
}

export function password(value) {
  if (typeof value !== 'string' || value.length < 8) fail(400, 'Password must be at least 8 characters.');
  if (Buffer.byteLength(value) > 72) fail(400, 'Password is too long.');
  return value;
}

export function phone(value, { optional = false } = {}) {
  const raw = str(value, 'Mobile number', { max: 20, optional });
  if (!raw) return '';
  const digits = raw.replace(/[\s-]/g, '').replace(/^(\+91|91(?=\d{10}$)|0(?=\d{10}$))/, '');
  if (!/^[6-9]\d{9}$/.test(digits)) fail(400, 'Enter a valid 10-digit Indian mobile number.');
  return digits;
}

export function objectId(value, label = 'Item') {
  if (typeof value !== 'string' || !mongoose.isValidObjectId(value) || value.length !== 24) fail(404, `${label} not found.`);
  return value;
}

export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
