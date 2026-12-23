import { env } from '../config/env.js';

const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

function buildFallbackBrief(plannerData) {
  const { meta, summary, clients } = plannerData;
  const urgent = clients.filter((c) => c.priority === 'URGENT');
  const attention = clients.filter((c) => c.priority === 'ATTENTION');

  const lines = [
    `Today is ${meta.dateIST} (${meta.daysRemaining} day(s) left in ${meta.monthName}).`,
    `Active Clients: ${summary.activeClients} | Total Remaining Deliverables: ${summary.totalRemainingWork}.`,
  ];

  if (urgent.length > 0) {
    const names = urgent
      .slice(0, 3)
      .map((c) => {
        const tasks = c.todayTasks.map((t) => `${t.count} ${t.label}`).join(', ');
        return `${c.businessName} (${tasks || `${c.overallRemaining} remaining`})`;
      })
      .join('; ');
    lines.push(`Urgent Priority Today: ${names}.`);
  } else if (attention.length > 0) {
    const names = attention
      .slice(0, 3)
      .map((c) => `${c.businessName} (${c.overallRemaining} remaining)`)
      .join('; ');
    lines.push(`Needs Attention: ${names}.`);
  } else if (summary.totalRemainingWork === 0) {
    lines.push('All active clients have completed their monthly targets.');
  } else {
    lines.push('All active clients are currently on track for this month.');
  }

  return lines.join('\n');
}

function buildPlannerContextText(plannerData) {
  const { meta, summary, clients } = plannerData;
  const compactClients = clients.map((c) => ({
    businessName: c.businessName,
    packageName: c.packageName,
    priority: c.priority,
    completed: `${c.overallCompleted}/${c.overallTarget} (${c.overallProgressPercent}%)`,
    remainingTotal: c.overallRemaining,
    todaySuggested: c.todayTasks.map((t) => `${t.count} ${t.label} (${t.remaining} left)`),
    payment: c.payment
      ? `${c.payment.currency} ${c.payment.amountPaid}/${c.payment.monthlyFee} (${c.payment.paymentStatus})`
      : 'N/A',
  }));

  return JSON.stringify({ meta, summary, clients: compactClients }, null, 2);
}

async function callGemini(contents, systemInstruction) {
  if (!env.geminiApiKey) {
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(env.geminiApiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 700,
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      console.error('[Gemini API Error]', res.status, errText.slice(0, 200));
      return null;
    }

    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    return text ? text.trim() : null;
  } catch (err) {
    console.error('[Gemini Fetch Error]', err.message);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function generatePlannerBrief(plannerData) {
  const fallback = buildFallbackBrief(plannerData);
  if (!env.geminiApiKey) {
    return { text: fallback, source: 'engine' };
  }

  const systemInstruction =
    'You are an agency operations assistant for Jugarr. Give a concise, practical daily action brief (3-5 bullet points) based strictly on the provided JSON data. Mention exact client names, days left, and exact counts. Never invent data.';

  const prompt = `Here is today's live client delivery data:\n${buildPlannerContextText(
    plannerData
  )}\n\nSummarize what the agency owner should prioritize today.`;

  const aiText = await callGemini(
    [{ role: 'user', parts: [{ text: prompt }] }],
    systemInstruction
  );

  return aiText ? { text: aiText, source: 'gemini' } : { text: fallback, source: 'engine' };
}

export async function chatWithPlannerAI({ plannerData, message, history = [] }) {
  if (!env.geminiApiKey) {
    return {
      reply: `${buildFallbackBrief(plannerData)}\n\n(Note: GEMINI_API_KEY is not configured on the server, showing calculated summary.)`,
      source: 'engine',
    };
  }

  const systemInstruction = `You are Jugarr's AI Operations Assistant inside the Admin Daily Planner.
You have the complete, live real-time database snapshot below for ${plannerData.meta.dateIST} (${plannerData.meta.daysRemaining} days left in ${plannerData.meta.monthName} ${plannerData.meta.year}).
Rules:
- Answer in the same language style as the user (English or Hinglish).
- Use ONLY the exact numbers, client names, deliverables, remaining counts, and payment figures from the live data below.
- If the user asks what to do today, calculate and prioritize clearly by urgency and days remaining.
- Keep answers concise, structured, and actionable.

LIVE AGENCY DATA:
${buildPlannerContextText(plannerData)}`;

  const formattedHistory = history
    .slice(-8)
    .filter((m) => m && typeof m.text === 'string' && m.text.trim())
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.text }],
    }));

  formattedHistory.push({
    role: 'user',
    parts: [{ text: message }],
  });

  const aiReply = await callGemini(formattedHistory, systemInstruction);

  if (!aiReply) {
    return {
      reply: `AI is temporarily busy. Here is your live calculated summary:\n\n${buildFallbackBrief(
        plannerData
      )}`,
      source: 'engine',
    };
  }

  return { reply: aiReply, source: 'gemini' };
}
