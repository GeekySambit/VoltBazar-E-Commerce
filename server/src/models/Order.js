import mongoose from 'mongoose';
import { ORDER_STATUSES, PAYMENT_STATUSES } from '../constants.js';
import { addressSchema } from './User.js';

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: [
      {
        _id: false,
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
        name: String,
        slug: String,
        brand: String,
        price: Number,
        mrp: Number,
        qty: Number,
        image: String,
        art: { type: { type: String }, color: String },
      },
    ],
    address: { type: addressSchema, required: true },
    subtotal: Number,
    discount: Number,
    shippingFee: Number,
    total: Number,
    gstIncluded: Number,
    couponCode: { type: String, default: '' },
    paymentMethod: { type: String, enum: ['cod', 'razorpay'], required: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'pending' },
    status: { type: String, enum: ORDER_STATUSES, required: true, index: true },
    stockReserved: { type: Boolean, default: false },
    razorpay: { orderId: { type: String, index: true }, paymentId: String },
    tracking: { type: String, default: '' },
    history: [{ _id: false, status: String, note: String, at: { type: Date, default: Date.now } }],
    expiresAt: Date,
    paidAt: Date,
    deliveredAt: Date,
  },
  { timestamps: true },
);

export default mongoose.model('Order', orderSchema);
