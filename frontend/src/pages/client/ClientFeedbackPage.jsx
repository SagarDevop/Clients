import { useState, useEffect, useCallback } from 'react';
import { MessageSquare, Star, Send } from 'lucide-react';
import { api } from '../../api/axios';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../utils/formatters';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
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
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-semibold text-[#172B4D]">Feedback</h1>
        <p className="text-xs text-[#64748B]">
          Share your feedback or suggestions directly with the agency.
        </p>
      </div>

      {/* Feedback Box */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-4"
      >
        <div>
          <label className="block text-xs font-medium text-[#334155] mb-1.5">
            Rate our service (optional)
          </label>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setRating(num)}
                className="p-1 rounded hover:bg-[#F8FAFC] cursor-pointer"
                aria-label={`Rate ${num} stars`}
              >
                <Star
                  className={`w-5 h-5 ${
                    num <= rating
                      ? 'fill-[#D97706] text-[#D97706]'
                      : 'text-[#CBD5E1]'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#334155] mb-1.5">
            Your Feedback *
          </label>
          <textarea
            rows={4}
            required
            minLength={3}
            maxLength={2000}
            placeholder="Write your feedback here..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full p-3 text-sm border border-[#E2E8F0] rounded-md focus:outline-none focus:border-[#172B4D]"
          />
        </div>

        <div className="flex justify-end">
          <Button type="submit" loading={submitting}>
            <Send className="w-3.5 h-3.5" /> Send Feedback
          </Button>
        </div>
      </form>

      {/* Previous Feedback */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-semibold text-[#172B4D]">Your Sent Feedback</h2>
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
                className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {fb.rating && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#D97706]">
                        <Star className="w-3.5 h-3.5 fill-[#D97706]" /> {fb.rating}/5
                      </span>
                    )}
                    <span className="text-xs text-[#64748B]">
                      {formatDateTime(fb.createdAt)}
                    </span>
                  </div>
                  <Badge variant={fb.status === 'REVIEWED' ? 'success' : 'navy'}>
                    {fb.status === 'REVIEWED' ? 'Reviewed' : 'Sent'}
                  </Badge>
                </div>
                <p className="text-sm text-[#0F172A] leading-relaxed whitespace-pre-wrap">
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
