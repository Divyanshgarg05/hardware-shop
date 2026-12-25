import mongoose from 'mongoose';

const itemSchema = new mongoose.Schema({
  name:        { type: String, required: true, trim: true },
  category:    { type: String, required: true, trim: true, index: true },
  brand:       { type: String, trim: true },
  description: { type: String, trim: true },
  price:       { type: Number, min: 0 },
  unit:        { type: String, default: 'piece' },
  inStock:     { type: Boolean, default: true },
  image: {
    url:      { type: String, required: true },
    publicId: { type: String, required: true }
  }
}, { timestamps: true });

export default mongoose.model('Item', itemSchema);