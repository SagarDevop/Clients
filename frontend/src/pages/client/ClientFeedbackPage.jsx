import { useState, useEffect, useCallback } from 'react';
import { MessageSquare, Star, Send } from 'lucide-react';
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
      toast.success('Feedback sent to your agency team');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="pt-1">
        <h1 className="text-xl font-bold text-[#171923]">Feedback</h1>
        <p className="text-xs text-[#747B8C] mt-0.5">
          Share your feedback or suggestions with the agency.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E8EAF2] rounded-2xl p-4 shadow-[0_2px_10px_rgba(23,25,35,0.04)] space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#171923]">Rate our work</span>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setRating(num)}
                className="p-1 rounded-lg hover:bg-[#F5F6FC] cursor-pointer"
                aria-label={`Rate ${num} stars`}
              >
                <Star
                  className={`w-5 h-5 ${
                    num <= rating ? 'fill-[#D97706] text-[#D97706]' : 'text-[#E8EAF2]'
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
          placeholder="Write your feedback here..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full p-3 text-sm bg-[#F5F6FC] border border-[#E8EAF2] rounded-xl focus:outline-none focus:border-[#2457F5]"
        />

        <button
          type="submit"
          disabled={submitting}
          className="w-full h-10 rounded-full bg-[#2457F5] hover:bg-[#1E4AD4] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" /> {submitting ? 'Sending...' : 'Send Feedback'}
        </button>
      </form>

      <div className="space-y-2.5">
        <h2 className="text-xs font-semibold text-[#747B8C] uppercase tracking-wider px-1">
          Sent Feedback
        </h2>
        {loading ? (
          <TableSkeleton rows={3} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title="No feedback sent yet"
            description="Your submitted feedback will appear here."
          />
        ) : (
          <div className="space-y-2.5">
            {items.map((fb) => (
              <div
                key={fb._id}
                className="bg-white border border-[#E8EAF2] rounded-2xl p-4 shadow-[0_2px_10px_rgba(23,25,35,0.04)] space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {fb.rating && (
                      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#D97706]">
                        <Star className="w-3.5 h-3.5 fill-[#D97706]" /> {fb.rating}/5
                      </span>
                    )}
                    <span className="text-[11px] text-[#747B8C]">
                      {formatDateTime(fb.createdAt)}
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                      fb.status === 'REVIEWED'
                        ? 'bg-[#DCFCE7] text-[#16A34A]'
                        : 'bg-[#EEF2FF] text-[#2457F5]'
                    }`}
                  >
                    {fb.status === 'REVIEWED' ? 'Reviewed' : 'Sent'}
                  </span>
                </div>
                <p className="text-sm text-[#171923] leading-relaxed whitespace-pre-wrap">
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
