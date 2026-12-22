import mongoose from 'mongoose';

export const ACTIVITY_ACTIONS = [
  'CLIENT_CREATED',
  'CLIENT_UPDATED',
  'CLIENT_DEACTIVATED',
  'CLIENT_ACTIVATED',
  'CLIENT_DELETED',
  'PACKAGE_CREATED',
  'PACKAGE_UPDATED',
  'PACKAGE_DEACTIVATED',
  'PACKAGE_ASSIGNED',
  'SUBSCRIPTION_CREATED',
  'SUBSCRIPTION_UPDATED',
  'DELIVERABLE_CREATED',
  'DELIVERABLE_PUBLISHED',
  'DELIVERABLE_APPROVED',
  'DELIVERABLE_REVERTED',
  'DELIVERABLE_EDITED',
  'DELIVERABLE_DELETED',
  'STORY_COUNT_SUBMITTED',
  'STORY_COUNT_APPROVED',
  'STORY_COUNT_CORRECTED',
  'PASSWORD_RESET',
];

const activityLogSchema = new mongoose.Schema(
  {
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Client',
      default: null,
      index: true,
    },
    subscriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MonthlySubscription',
      default: null,
    },
    deliverableId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Deliverable',
      default: null,
    },
    action: {
      type: String,
      enum: ACTIVITY_ACTIONS,
      required: true,
      index: true,
    },
    oldValue: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    newValue: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
      index: true,
    },
  },
  {
    versionKey: false,
  }
);

activityLogSchema.index({ clientId: 1, createdAt: -1 });

export const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
