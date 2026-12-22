import { useState, useEffect, useCallback } from 'react';
import { MessageCircle, Star, Send } from 'lucide-react';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../utils/formatters';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';

export function ClientFeedbackPage() {
  const toast = useToast();
  const [message, setMessage] = useState('');
  const [rating, setRating] = useState(5);
  const [submitting, setSubmitting] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadFeedback = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/client/feedback');
      setItems(res.data.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadFeedback();
  }, [loadFeedback]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (message.trim().length < 3) {
      toast.error('Please write at least 3 characters');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/client/feedback', {
        message: message.trim(),
        rating,
      });
      setItems((prev) => [res.data.data, ...prev]);
      setMessage('');
      setRating(5);
      toast.success('Feedback sent to Jugarr');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#DBDBDB] rounded-xl p-4">
        <h1 className="text-base font-bold text-[#262626]">Feedback</h1>
        <p className="text-xs text-[#737373]">Send feedback or requests to the Jugarr team.</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#DBDBDB] rounded-xl p-4 space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#262626]">Rate Experience</span>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setRating(num)}
                className="p-1 rounded hover:bg-[#FAFAFA] cursor-pointer"
                aria-label={`Rate ${num} stars`}
              >
                <Star
                  className={`w-5 h-5 ${
                    num <= rating ? 'fill-[#F58529] text-[#F58529]' : 'text-[#DBDBDB]'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>

        <textarea
          rows={3}
          required
          minLength={3}
          maxLength={2000}
          placeholder="Write a message..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full p-3 text-sm bg-[#FAFAFA] border border-[#DBDBDB] rounded-lg focus:outline-none focus:border-[#262626]"
        />

        <button
          type="submit"
          disabled={submitting}
          className="w-full h-10 rounded-lg bg-[#0095F6] hover:bg-[#1877F2] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Send className="w-4 h-4" /> {submitting ? 'Sending...' : 'Send Feedback'}
        </button>
      </form>

      <div className="space-y-2.5">
        <h2 className="text-xs font-bold text-[#737373] uppercase tracking-wider px-1">
          Sent Messages
        </h2>
        {loading ? (
          <TableSkeleton rows={3} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={MessageCircle}
            title="No feedback sent yet"
            description="Your messages to Jugarr will appear here."
          />
        ) : (
          <div className="space-y-2.5">
            {items.map((fb) => (
              <div
                key={fb._id}
                className="bg-white border border-[#DBDBDB] rounded-xl p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {fb.rating && (
                      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#F58529]">
                        <Star className="w-3.5 h-3.5 fill-[#F58529]" /> {fb.rating}/5
                      </span>
                    )}
                    <span className="text-[11px] text-[#737373]">
                      {formatDateTime(fb.createdAt)}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      fb.status === 'REVIEWED'
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : 'bg-[#EFEFEF] text-[#262626]'
                    }`}
                  >
                    {fb.status === 'REVIEWED' ? 'Reviewed' : 'Sent'}
                  </span>
                </div>
                <p className="text-sm text-[#262626] leading-relaxed whitespace-pre-wrap">
                  {fb.message}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
