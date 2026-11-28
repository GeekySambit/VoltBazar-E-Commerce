import mongoose from 'mongoose';
import { CATEGORY_SLUGS, ART_TYPES } from '../constants.js';

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 150 },
    slug: { type: String, required: true, unique: true },
    brand: { type: String, required: true, trim: true, maxlength: 60 },
    category: { type: String, required: true, enum: CATEGORY_SLUGS },
    description: { type: String, default: '', maxlength: 3000 },
    price: { type: Number, required: true, min: 1 },
    mrp: { type: Number, required: true, min: 1 },
    discount: { type: Number, default: 0 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    sold: { type: Number, default: 0 },
    images: [{ type: String }],
    art: {
      type: { type: String, enum: ART_TYPES, default: 'phone' },
      color: { type: String, default: '#3a4256' },
    },
    highlights: [String],
    specs: [{ _id: false, label: String, value: String }],
    featured: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    rating: { type: Number, default: 0 },
    numReviews: { type: Number, default: 0 },
  },
  { timestamps: true },
);

productSchema.pre('validate', function () {
  if (this.mrp < this.price) this.mrp = this.price;
  this.discount = this.mrp ? Math.round(((this.mrp - this.price) / this.mrp) * 100) : 0;
});

productSchema.index({ category: 1, price: 1 });

export default mongoose.model('Product', productSchema);
