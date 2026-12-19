import React, { useState } from 'react';
import { X, Flag, CheckCircle2, AlertCircle } from 'lucide-react';
import { submitReport } from '../lib/firestoreApi';
import { LIMITS, REPORT_REASONS, TAKEDOWN_EMAIL, type ReportReason } from '../types';

interface ReportModalProps {
  target: {
    targetType: 'post' | 'comment' | 'user';
    targetId: string;
    parentPostId?: string;
    targetTitle: string;
  } | null;
  reporterId: string;
  emailVerified: boolean;
  onClose: () => void;
}

export function ReportModal({ target, reporterId, emailVerified, onClose }: ReportModalProps) {
  const [reason, setReason] = useState<ReportReason>('copyright');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  if (!target) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!emailVerified) {
      setError('Please verify your email address before submitting a moderation report.');
      return;
    }
    setBusy(true);
    try {
      await submitReport({
        targetType: target.targetType,
        targetId: target.targetId,
        parentPostId: target.parentPostId || '',
        targetTitle: target.targetTitle,
        reporterId,
        reason,
        details,
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleClose = () => {
    setDone(false);
    setDetails('');
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Report content"
    >
      <div className="w-full sm:max-w-md bg-white dark:bg-[#111923] rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <Flag className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Report {target.targetType}</h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close report dialog"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {done ? (
          <div className="py-4 space-y-4">
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-900/60 text-sm text-teal-900 dark:text-teal-200">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <span>
                Report queued for moderator review. Thank you for keeping SomaHub safe for learners. For urgent copyright notices, email {TAKEDOWN_EMAIL}.
              </span>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="w-full min-h-[44px] rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
              Target: <span className="font-medium text-slate-800 dark:text-slate-200">{target.targetTitle}</span>
            </p>

            {error && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm text-red-800 dark:text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-2">
              {REPORT_REASONS.map((r) => (
                <label
                  key={r.value}
                  className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                    reason === r.value
                      ? 'border-[#0F766E] bg-teal-50/50 dark:bg-teal-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900'
                  }`}
                >
                  <input
                    type="radio"
                    name="reason"
                    value={r.value}
                    checked={reason === r.value}
                    onChange={() => setReason(r.value)}
                    className="mt-1 accent-[#0F766E]"
                  />
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{r.label}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{r.hint}</div>
                  </div>
                </label>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Optional details ({details.length}/{LIMITS.reportDetailsMax})
              </label>
              <textarea
                rows={3}
                maxLength={LIMITS.reportDetailsMax}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Share context or source URL for copyright review..."
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[44px] px-4 text-sm font-medium text-slate-600 dark:text-slate-300 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[44px] px-5 text-sm font-medium bg-amber-700 hover:bg-amber-800 text-white rounded-xl cursor-pointer disabled:opacity-60"
              >
                {busy ? 'Submitting...' : 'Submit report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
