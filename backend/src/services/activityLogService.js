import { ActivityLog } from '../models/ActivityLog.js';

export async function recordActivity({
  actorId,
  clientId = null,
  subscriptionId = null,
  deliverableId = null,
  action,
  oldValue = null,
  newValue = null,
  description,
}, session = null) {
  const payload = {
    actorId,
    clientId,
    subscriptionId,
    deliverableId,
    action,
    oldValue,
    newValue,
    description,
  };

  if (session) {
    const [created] = await ActivityLog.create([payload], { session });
    return created;
  }

  return ActivityLog.create(payload);
}
