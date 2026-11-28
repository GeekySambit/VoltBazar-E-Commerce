import { api } from './api.js';

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      reject(new Error('The payment window could not load. Check your connection or ad blocker, then try again.'));
    };
    document.body.appendChild(script);
  });
}

// Resolves with the paid order, or null if the buyer closes the payment window.
export async function payOnline({ order, payment, user, storeName }) {
  await loadCheckout();
  return new Promise((resolve, reject) => {
    const checkout = new window.Razorpay({
      key: payment.keyId,
      order_id: payment.orderId,
      amount: payment.amount,
      currency: payment.currency,
      name: storeName,
      description: `Order ${order.orderNumber}`,
      prefill: { name: user.name, email: user.email, contact: order.address.phone },
      theme: { color: '#2438d6' },
      handler: (response) => {
        api(`/orders/${order._id}/verify`, { method: 'POST', body: response }).then((r) => resolve(r.order), reject);
      },
      modal: { ondismiss: () => resolve(null) },
    });
    checkout.open();
  });
}
