import mongoose from 'mongoose';

const packageSnapshotSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    reels: { type: Number, min: 0, default: 0 },
    staticPosts: { type: Number, min: 0, default: 0 },
    carousels: { type: Number, min: 0, default: 0 },
    stories: { type: Number, min: 0, default: 0 },
    other: { type: Number, min: 0, default: 0 },
  },
  { _id: false }
);

const storySlotSchema = new mongoose.Schema(
  {
    slotNumber: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['PENDING', 'APPROVED'], required: true },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const monthlySubscriptionSchema = new mongoose.Schema(
  {
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      required: true,
      index: true,
    },
    packageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Package',
      required: true,
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: true,
      min: 2020,
      max: 2100,
    },
    packageSnapshot: {
      type: packageSnapshotSchema,
      required: true,
    },
    storySubmittedCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    storyApprovedCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    storySlots: {
      type: [storySlotSchema],
      default: [],
    },
    storyApprovalStatus: {
      type: String,
      enum: ['NONE', 'PENDING', 'APPROVED'],
      default: 'NONE',
    },
    storyLastUpdatedAt: {
      type: Date,
      default: null,
    },
    subscriptionStatus: {
      type: String,
      enum: ['ACTIVE', 'PAUSED', 'COMPLETED'],
      default: 'ACTIVE',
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

monthlySubscriptionSchema.index({ clientId: 1, year: 1, month: 1 }, { unique: true });

export const MonthlySubscription = mongoose.model('MonthlySubscription', monthlySubscriptionSchema);
