import crypto from 'node:crypto';
import { config } from '../config.js';
import { fail } from './validate.js';

export async function createRazorpayOrder({ amountRupees, receipt }) {
  const { keyId, keySecret, apiUrl } = config.razorpay;
  let response;
  try {
    response = await fetch(`${apiUrl}/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
      },
      body: JSON.stringify({ amount: Math.round(amountRupees * 100), currency: 'INR', receipt }),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    fail(502, 'The payment service could not be reached. Try again or choose cash on delivery.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.id) {
    console.error('Razorpay order failed:', response.status, data?.error?.description || '');
    fail(502, data?.error?.description || 'The payment could not be started. Try again or choose cash on delivery.');
  }
  return data;
}

export function validSignature(payload, signature, secret) {
  if (!secret || typeof signature !== 'string') return false;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
