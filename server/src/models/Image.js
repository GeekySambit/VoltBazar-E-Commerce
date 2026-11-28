import mongoose from 'mongoose';

// Uploaded product photos live in MongoDB so they survive redeploys on hosts with temporary disks.
const imageSchema = new mongoose.Schema(
  {
    data: { type: Buffer, required: true },
    contentType: { type: String, required: true },
  },
  { timestamps: true },
);

export default mongoose.model('Image', imageSchema);
