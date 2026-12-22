import mongoose from 'mongoose';

const packageSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Package name is required'],
      trim: true,
      unique: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    deliverables: {
      reels: { type: Number, min: 0, default: 0 },
      staticPosts: { type: Number, min: 0, default: 0 },
      carousels: { type: Number, min: 0, default: 0 },
      stories: { type: Number, min: 0, default: 0 },
      other: { type: Number, min: 0, default: 0 },
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const Package = mongoose.model('Package', packageSchema);
