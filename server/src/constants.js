export const CATEGORIES = [
  { slug: 'smartphones', label: 'Smartphones', art: 'phone' },
  { slug: 'laptops', label: 'Laptops', art: 'laptop' },
  { slug: 'tablets', label: 'Tablets', art: 'tablet' },
  { slug: 'audio', label: 'Audio', art: 'headphones' },
  { slug: 'wearables', label: 'Smartwatches', art: 'watch' },
  { slug: 'televisions', label: 'Televisions', art: 'tv' },
  { slug: 'cameras', label: 'Cameras', art: 'camera' },
  { slug: 'gaming', label: 'Gaming', art: 'gamepad' },
  { slug: 'accessories', label: 'Accessories', art: 'mouse' },
];

export const CATEGORY_SLUGS = CATEGORIES.map((c) => c.slug);

export const ART_TYPES = [
  'phone', 'laptop', 'tablet', 'headphones', 'earbuds', 'speaker', 'watch', 'tv', 'camera',
  'console', 'gamepad', 'mouse', 'keyboard', 'powerbank', 'charger', 'drive', 'router',
];

// Order fulfilment moves forward through this list. Cancellation is handled separately.
export const FULFILMENT_FLOW = ['placed', 'confirmed', 'packed', 'shipped', 'delivered'];
export const ORDER_STATUSES = ['awaiting_payment', ...FULFILMENT_FLOW, 'cancelled'];
export const CUSTOMER_CANCELLABLE = ['awaiting_payment', 'placed', 'confirmed', 'packed'];
export const PAYMENT_STATUSES = ['pending', 'paid', 'refund_required', 'refunded', 'not_charged'];

export const STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh',
  'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry',
  'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal',
];
