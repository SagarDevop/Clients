import mongoose from 'mongoose';

export const DELIVERABLE_TYPES = ['REEL', 'STATIC_POST', 'CAROUSEL', 'OTHER'];
export const DELIVERABLE_STATUSES = ['PLANNED', 'PENDING_APPROVAL', 'APPROVED'];

const deliverableSchema = new mongoose.Schema(
  {
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      required: true,
      index: true,
    },
    subscriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MonthlySubscription',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: DELIVERABLE_TYPES,
      required: true,
    },
    customServiceName: {
      type: String,
      trim: true,
      default: '',
    },
    slotNumber: {
      type: Number,
      min: 1,
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Deliverable title is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    scheduledDate: {
      type: Date,
      default: null,
    },
    publishedDate: {
      type: Date,
      default: null,
    },
    publishedUrl: {
      type: String,
      trim: true,
      default: '',
    },
    internalNote: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: DELIVERABLE_STATUSES,
      default: 'PLANNED',
      index: true,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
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

deliverableSchema.index({ subscriptionId: 1, status: 1 });
deliverableSchema.index({ clientId: 1, status: 1 });
deliverableSchema.index(
  { subscriptionId: 1, type: 1, customServiceName: 1, slotNumber: 1 },
  { unique: true, partialFilterExpression: { slotNumber: { $type: 'number' } } }
);

export const Deliverable = mongoose.model('Deliverable', deliverableSchema);
