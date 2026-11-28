import { useStore } from '../context/StoreContext.jsx';
import { useTitle } from '../lib/hooks.js';
import { inr } from '../lib/format.js';

// Starter policy text. Replace it with terms that match how your business really works,
// and have them checked by a professional before you take orders.
function pages({ store, shipping }) {
  return {
    about: ['About us', [
      ['What we sell', `${store.name} is an online store for mobiles, computers, televisions, audio, cameras, gaming and accessories.`],
      ['How we price', 'Prices are in Indian rupees and include GST. The total at checkout is the amount you pay.'],
    ]],
    contact: ['Contact us', [
      ['Email', store.email], ['Phone', store.phone], ['Address', store.address],
      ...(store.gstin ? [['GSTIN', store.gstin]] : []),
      ['About an order', 'Send us your order number so we can help faster.'],
    ]],
    shipping: ['Shipping policy', [
      ['Delivery charge', `Delivery is free on orders of ${inr(shipping.freeAbove)} or more. Smaller orders pay ${inr(shipping.fee)}.`],
      ['Dispatch and delivery', 'Orders are usually dispatched within 2 working days and delivered in 3 to 7 working days, depending on the PIN code.'],
      ['Tracking', 'Open My orders to see the current status and courier details.'],
    ]],
    returns: ['Returns and refunds', [
      ['Cancellation', 'You can cancel from My orders any time before the order is shipped.'],
      ['Returns', 'If an item arrives damaged, defective or different from what you ordered, contact us within 7 days of delivery. Keep the box, accessories and bill.'],
      ['Refunds', 'Approved refunds go to the original payment method, usually within 5 to 7 working days. For cash on delivery orders we ask for bank or UPI details.'],
      ['Warranty', 'Products carry the manufacturer’s warranty, handled by the brand’s authorised service centres.'],
    ]],
    privacy: ['Privacy policy', [
      ['What we collect', 'Your name, email, mobile number, delivery addresses and order history. Card and UPI details are handled by the payment provider and are not stored by us.'],
      ['Why we use it', 'To process orders, deliver them, support you and meet legal and tax duties.'],
      ['Who sees it', 'Delivery partners, our payment provider and service providers who run this website, only as needed. We do not sell your data.'],
      ['Cookies and storage', 'A cookie keeps you logged in, and your browser stores your cart.'],
      ['Your choices', `To see, correct or delete your data, write to ${store.email}.`],
    ]],
    terms: ['Terms of use', [
      ['Orders', 'An order is accepted when we confirm it. We may cancel an order if an item is unavailable or a price was listed in error, and will refund any amount paid.'],
      ['Accounts', 'Keep your password private. You are responsible for activity on your account.'],
      ['Product information', 'Illustrations and descriptions are a guide. Check the manufacturer’s specifications for exact details.'],
      ['Law', 'These terms are governed by the laws of India.'],
    ]],
  };
}

export default function Info({ page }) {
  const config = useStore();
  const [title, sections] = pages(config)[page];
  useTitle(title);
  return (
    <div className="wrap page prose-page">
      <h1>{title}</h1>
      {sections.map(([heading, text]) => (
        <section key={heading}><h2>{heading}</h2><p>{text}</p></section>
      ))}
    </div>
  );
}
