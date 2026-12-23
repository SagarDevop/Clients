import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  CalendarClock,
  AlertTriangle,
  CheckCircle2,
  Send,
  RefreshCw,
  ArrowRight,
  Bot,
} from 'lucide-react';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { useWebSocket } from '../../context/WebSocketContext';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { ProgressBar } from '../../components/common/ProgressBar';
import { CardSkeleton, TableSkeleton } from '../../components/common/LoadingSkeleton';

const PRIORITY_BADGE = {
  URGENT: { label: 'Urgent', variant: 'danger' },
  ATTENTION: { label: 'Attention', variant: 'warning' },
  ON_TRACK: { label: 'On Track', variant: 'navy' },
  COMPLETED: { label: 'Completed', variant: 'success' },
};

const QUICK_PROMPTS = [
  'Aaj sabse urgent kaam kya hai?',
  'Kis client ke kitne deliverables bache hain?',
  "Make today's priority schedule",
];

function renderInlineMarkdown(text) {
  const parts = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={match.index} className="font-semibold text-[#171923]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={match.index} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function FormattedText({ text = '', isUser = false }) {
  if (isUser) {
    return <span className="whitespace-pre-wrap">{text}</span>;
  }

  const lines = String(text).split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="h-1" />;

        const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-2">
              <span className="text-[#DC2626] font-bold leading-5">•</span>
              <span className="flex-1 leading-relaxed">
                {renderInlineMarkdown(bulletMatch[1])}
              </span>
            </div>
          );
        }

        const numMatch = line.match(/^(\d+\.)\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-2">
              <span className="text-[#DC2626] font-semibold">{numMatch[1]}</span>
              <span className="flex-1 leading-relaxed">
                {renderInlineMarkdown(numMatch[2])}
              </span>
            </div>
          );
        }

        return (
          <p key={idx} className="leading-relaxed">
            {renderInlineMarkdown(line)}
          </p>
        );
      })}
    </div>
  );
}

export function AdminDailyPlannerPage() {
  const toast = useToast();
  const { subscribe, onReconnect } = useWebSocket();

  const [planner, setPlanner] = useState(null);
  const [aiBrief, setAiBrief] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshingBrief, setRefreshingBrief] = useState(false);

  // AI Chat state
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hi! I have your live client delivery data for this month. Ask me what to prioritize today, which client is behind schedule, or how much work is remaining.',
    },
  ]);
  const [sendingChat, setSendingChat] = useState(false);
  const chatEndRef = useRef(null);

  const loadPlanner = useCallback(
    async (skipAi = false) => {
      try {
        const res = await api.get('/admin/daily-planner', {
          params: skipAi ? { skipAi: 'true' } : {},
        });
        setPlanner(res.data.data.planner);
        if (res.data.data.aiBrief) {
          setAiBrief(res.data.data.aiBrief);
        }
      } catch (err) {
        toast.error(err.message);
      } finally {
        setLoading(false);
        setRefreshingBrief(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    loadPlanner(false);
  }, [loadPlanner]);

  useEffect(() => {
    return onReconnect(() => {
      loadPlanner(true);
    });
  }, [onReconnect, loadPlanner]);

  // Live updates on 12 AM IST rollover or any deliverable/story/payment mutation
  useEffect(() => {
    return subscribe((msg) => {
      if (msg.event === 'planner:rollover') {
        loadPlanner(false);
      } else if (
        msg.event === 'story:updated' ||
        msg.event === 'deliverable:approved' ||
        msg.event === 'deliverable:reverted' ||
        msg.event === 'deliverable:updated' ||
        msg.event === 'subscription:updated'
      ) {
        loadPlanner(true);
      }
    });
  }, [subscribe, loadPlanner]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleRefreshBrief = () => {
    setRefreshingBrief(true);
    loadPlanner(false);
  };

  const sendChatMessage = async (textToSend) => {
    const trimmed = (textToSend ?? chatInput).trim();
    if (!trimmed || sendingChat) return;

    const userMsg = { role: 'user', text: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setChatInput('');
    setSendingChat(true);

    try {
      const res = await api.post('/admin/daily-planner/chat', {
        message: trimmed,
        history: messages,
      });
      if (res.data.data.planner) {
        setPlanner(res.data.data.planner);
      }
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: res.data.data.reply },
      ]);
    } catch (err) {
      toast.error(err.message);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Error: ${err.message}` },
      ]);
    } finally {
      setSendingChat(false);
    }
  };

  if (loading && !planner) {
    return (
      <div className="space-y-4">
        <CardSkeleton count={4} />
        <TableSkeleton rows={5} />
      </div>
    );
  }

  const meta = planner?.meta || {};
  const summary = planner?.summary || {};
  const clients = planner?.clients || [];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#171923]">Daily Planner &amp; AI Assistant</h1>
          <p className="text-xs text-[#747B8C] mt-0.5">
            {meta.dateIST} · <strong>{meta.daysRemaining}</strong> day(s) left in {meta.monthName}{' '}
            (auto-updates at 12:00 AM IST &amp; on every delivery)
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          loading={refreshingBrief}
          onClick={handleRefreshBrief}
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh AI Brief
        </Button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#E8EAF2] rounded-2xl p-4 shadow-[0_2px_10px_rgba(23,25,35,0.04)]">
          <div className="flex items-center justify-between text-xs text-[#747B8C]">
            <span>Days Remaining</span>
            <CalendarClock className="w-4 h-4 text-[#DC2626]" />
          </div>
          <div className="text-2xl font-bold text-[#171923] mt-1.5">{meta.daysRemaining ?? 0}</div>
          <div className="text-[11px] text-[#747B8C] mt-0.5">
            Day {meta.currentDay} of {meta.totalDaysInMonth}
          </div>
        </div>

        <div className="bg-white border border-[#E8EAF2] rounded-2xl p-4 shadow-[0_2px_10px_rgba(23,25,35,0.04)]">
          <div className="flex items-center justify-between text-xs text-[#747B8C]">
            <span>Urgent Clients</span>
            <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
          </div>
          <div className="text-2xl font-bold text-[#DC2626] mt-1.5">
            {summary.urgentClients ?? 0}
          </div>
          <div className="text-[11px] text-[#747B8C] mt-0.5">
            Out of {summary.activeClients ?? 0} active
          </div>
        </div>

        <div className="bg-white border border-[#E8EAF2] rounded-2xl p-4 shadow-[0_2px_10px_rgba(23,25,35,0.04)]">
          <div className="flex items-center justify-between text-xs text-[#747B8C]">
            <span>Suggested Today</span>
            <Sparkles className="w-4 h-4 text-[#D97706]" />
          </div>
          <div className="text-2xl font-bold text-[#171923] mt-1.5">
            {summary.totalTodayTasks ?? 0}
          </div>
          <div className="text-[11px] text-[#747B8C] mt-0.5">Deliverables to stay on pace</div>
        </div>

        <div className="bg-white border border-[#E8EAF2] rounded-2xl p-4 shadow-[0_2px_10px_rgba(23,25,35,0.04)]">
          <div className="flex items-center justify-between text-xs text-[#747B8C]">
            <span>Total Remaining</span>
            <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
          </div>
          <div className="text-2xl font-bold text-[#171923] mt-1.5">
            {summary.totalRemainingWork ?? 0}
          </div>
          <div className="text-[11px] text-[#747B8C] mt-0.5">
            {summary.completedClients ?? 0} client(s) 100% done
          </div>
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: AI Brief + Client Daily Plan List */}
        <div className="lg:col-span-7 space-y-4">
          {aiBrief && (
            <div className="bg-white border border-[#E8EAF2] rounded-2xl p-4 shadow-[0_2px_10px_rgba(23,25,35,0.04)] space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-[#DC2626] uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" /> Today&apos;s AI Briefing
                </div>
                <span className="text-[10px] font-medium text-[#747B8C]">
                  {aiBrief.source === 'gemini' ? 'Gemini AI' : 'Calculated'}
                </span>
              </div>
              <div className="text-xs text-[#171923]">
                <FormattedText text={aiBrief.text} />
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <h2 className="text-sm font-semibold text-[#171923]">
              Client-by-Client Today&apos;s Plan
            </h2>

            {clients.length === 0 ? (
              <div className="bg-white border border-[#E8EAF2] rounded-2xl p-6 text-center text-xs text-[#747B8C]">
                No active clients found.
              </div>
            ) : (
              clients.map((c) => {
                const badge = PRIORITY_BADGE[c.priority] || PRIORITY_BADGE.ON_TRACK;
                return (
                  <div
                    key={c.clientId}
                    className="bg-white border border-[#E8EAF2] rounded-2xl p-4 shadow-[0_2px_10px_rgba(23,25,35,0.04)] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-[#171923]">{c.businessName}</h3>
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                        </div>
                        <p className="text-xs text-[#747B8C] mt-0.5">
                          {c.packageName} · {c.overallCompleted}/{c.overallTarget} done (
                          {c.overallRemaining} remaining)
                        </p>
                      </div>
                      <Link
                        to={`/admin/clients/${c.clientId}`}
                        className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] hover:underline"
                      >
                        Open Grid <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>

                    <ProgressBar
                      percent={c.overallProgressPercent}
                      height="h-1.5"
                      color={c.priority === 'COMPLETED' ? 'bg-[#16A34A]' : 'bg-[#DC2626]'}
                    />

                    {c.todayTasks.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="text-[11px] font-medium text-[#747B8C] mr-1">
                          Today:
                        </span>
                        {c.todayTasks.map((t) => (
                          <span
                            key={t.label}
                            className="px-2.5 py-0.5 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[11px] font-semibold text-[#DC2626]"
                          >
                            {t.count} {t.label}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="text-xs font-medium text-[#16A34A]">
                        All monthly deliverables completed!
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Interactive AI Chat Assistant */}
        <div className="lg:col-span-5 bg-white border border-[#E8EAF2] rounded-2xl shadow-[0_2px_10px_rgba(23,25,35,0.04)] flex flex-col h-[540px] sticky top-20">
          <div className="px-4 py-3 border-b border-[#E8EAF2] flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-[#171923]">Jugarr AI Planner</div>
              <div className="text-[11px] text-[#747B8C]">
                Connected to live client &amp; delivery data
              </div>
            </div>
          </div>

          <div className="flex-1 p-4 overflow-y-auto space-y-3">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl text-xs ${
                    m.role === 'user'
                      ? 'bg-[#DC2626] text-white rounded-br-sm'
                      : 'bg-[#F5F6FC] text-[#171923] border border-[#E8EAF2] rounded-bl-sm'
                  }`}
                >
                  <FormattedText text={m.text} isUser={m.role === 'user'} />
                </div>
              </div>
            ))}
            {sendingChat && (
              <div className="flex justify-start">
                <div className="px-3.5 py-2 rounded-2xl bg-[#F5F6FC] border border-[#E8EAF2] text-xs text-[#747B8C]">
                  Calculating...
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick Prompt Chips */}
          <div className="px-3 py-2 border-t border-[#E8EAF2] flex flex-wrap items-center gap-1.5">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sendingChat}
                onClick={() => sendChatMessage(q)}
                className="px-2.5 py-1 rounded-full bg-[#F5F6FC] hover:bg-[#FEF2F2] border border-[#E8EAF2] text-[11px] font-medium text-[#171923] whitespace-nowrap cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendChatMessage();
            }}
            className="p-3 border-t border-[#E8EAF2] flex items-center gap-2"
          >
            <input
              type="text"
              placeholder="Ask about today's targets or any client..."
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              disabled={sendingChat}
              className="flex-1 h-9 px-3.5 text-xs bg-[#F5F6FC] border border-[#E8EAF2] rounded-full focus:outline-none focus:border-[#DC2626]"
            />
            <button
              type="submit"
              disabled={sendingChat || !chatInput.trim()}
              className="w-9 h-9 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
              aria-label="Send message"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
