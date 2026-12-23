import { buildDailyPlannerData } from '../services/dailyPlannerService.js';
import { generatePlannerBrief, chatWithPlannerAI } from '../services/geminiService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getDailyPlanner = asyncHandler(async (req, res) => {
  const planner = await buildDailyPlannerData();
  const skipAi = req.query.skipAi === 'true';

  const aiBrief = skipAi ? null : await generatePlannerBrief(planner);

  res.status(200).json({
    success: true,
    data: {
      planner,
      aiBrief,
    },
  });
});

export const chatDailyPlanner = asyncHandler(async (req, res) => {
  const message = (req.body?.message || '').trim();
  if (!message) {
    throw new ApiError(400, 'Please enter a message');
  }

  const history = Array.isArray(req.body?.history) ? req.body.history : [];
  const planner = await buildDailyPlannerData();
  const result = await chatWithPlannerAI({ plannerData: planner, message, history });

  res.status(200).json({
    success: true,
    data: {
      reply: result.reply,
      source: result.source,
      planner,
    },
  });
});
