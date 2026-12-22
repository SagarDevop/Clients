import { Feedback } from '../models/Feedback.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listFeedback = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.clientId) filter.clientId = req.query.clientId;
  if (req.query.status && req.query.status !== 'ALL') filter.status = req.query.status;

  const items = await Feedback.find(filter)
    .populate('clientId', 'businessName contactPerson')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  res.status(200).json({
    success: true,
    data: items,
  });
});

export const markFeedbackReviewed = asyncHandler(async (req, res) => {
  const fb = await Feedback.findById(req.params.id);
  if (!fb) {
    throw new ApiError(404, 'Feedback not found');
  }

  fb.status = 'REVIEWED';
  await fb.save();

  res.status(200).json({
    success: true,
    data: fb,
  });
});
