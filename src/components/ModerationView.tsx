import { useEffect, useState } from 'react';
import { CheckCircle2, Flag, ShieldAlert, Trash2 } from 'lucide-react';
import { deletePostById, fetchReports, updateReportStatus } from '../lib/firestoreApi';
import {
  formatRelativeTime,
  REPORT_REASONS,
  TAKEDOWN_EMAIL,
  type ReportItem,
  type UserProfile,
} from '../types';

interface ModerationViewProps {
  profile: UserProfile | null;
  isAdmin: boolean;
  onRequireAuth: () => void;
  onOpenPostById: (postId: string) => void;
  onPostRemoved: (postId: string) => void;
}

export function ModerationView({
  profile,
  isAdmin,
  onRequireAuth,
  onOpenPostById,
  onPostRemoved,
}: ModerationViewProps) {
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'open' | 'resolved'>('open');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [noteById, setNoteById] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!profile) return;
    let active = true;
    setLoading(true);
    setError('');
    fetchReports(isAdmin, profile.uid)
      .then((list) => {
        if (active) setReports(list);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load reports.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile?.uid, isAdmin]);

  if (!profile) {
    return (
      <div className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
        <ShieldAlert className="w-8 h-8 mx-auto text-amber-700 dark:text-amber-400" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Safety &amp; Moderation Queue</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          Sign in to track reports you have submitted, or manage flagged copyright, exam-leak, and harassment reports as a moderator. For urgent takedown requests, write to {TAKEDOWN_EMAIL}.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="min-h-[44px] px-6 rounded-xl bg-[#0F766E] text-white text-sm font-medium cursor-pointer"
        >
          Sign in
        </button>
      </div>
    );
  }

  const visible = reports.filter((r) => (filter === 'all' ? true : r.status === filter));

  const handleResolve = async (r: ReportItem, status: 'open' | 'resolved') => {
    const note = noteById[r.id] ?? r.resolutionNote;
    setReports((prev) =>
      prev.map((it) => (it.id === r.id ? { ...it, status, resolutionNote: note } : it))
    );
    try {
      await updateReportStatus(r.id, status, note);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update report.');
    }
  };

  const handleRemoveTargetPost = async (r: ReportItem) => {
    if (r.targetType !== 'post') return;
    try {
      await deletePostById(r.targetId);
      onPostRemoved(r.targetId);
      await handleResolve(r, 'resolved');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove reported post.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {isAdmin ? 'Moderation Queue' : 'My Submitted Reports'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {isAdmin
              ? 'Review copyright takedowns, exam leaks, spam, and minor safeguarding reports.'
              : 'Track the status of safety or copyright reports you have filed.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
          {(['open', 'resolved', 'all'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`min-h-[36px] px-3 text-xs font-medium rounded-lg capitalize cursor-pointer transition-colors ${
                filter === f
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm text-red-800 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          <div className="h-24 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
          <div className="h-24 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
        </div>
      ) : visible.length === 0 ? (
        <div className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-2">
          <CheckCircle2 className="w-7 h-7 mx-auto text-[#0F766E] dark:text-teal-400" />
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100">No {filter === 'all' ? '' : filter} reports</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Every post, E-Library link, and comment includes a one-tap Report button feeding directly into this queue.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((r) => {
            const reasonMeta = REPORT_REASONS.find((x) => x.value === r.reason);
            return (
              <div
                key={r.id}
                className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`font-semibold inline-flex items-center gap-1 ${r.status === 'open' ? 'text-amber-700 dark:text-amber-400' : 'text-[#0F766E] dark:text-teal-400'}`}>
                      <Flag className="w-3.5 h-3.5" />
                      {r.status === 'open' ? 'Open' : 'Resolved'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{reasonMeta?.label || r.reason}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{r.targetType}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeTime(r.createdAtMs)}</span>
                  </div>
                  {(r.targetType === 'post' || r.parentPostId) && (
                    <button
                      type="button"
                      onClick={() => onOpenPostById(r.targetType === 'post' ? r.targetId : r.parentPostId)}
                      className="text-[#0F766E] dark:text-teal-400 hover:underline font-medium cursor-pointer"
                    >
                      Inspect post
                    </button>
                  )}
                </div>

                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{r.targetTitle}</div>
                {r.details && <p className="text-sm text-slate-600 dark:text-slate-300">{r.details}</p>}
                {r.resolutionNote && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">
                    Resolution note: <span className="font-medium">{r.resolutionNote}</span>
                  </p>
                )}

                {isAdmin && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      maxLength={300}
                      value={noteById[r.id] ?? r.resolutionNote}
                      onChange={(e) => setNoteById((prev) => ({ ...prev, [r.id]: e.target.value }))}
                      placeholder="Optional moderator resolution note..."
                      className="flex-1 h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      {r.targetType === 'post' && r.status === 'open' && (
                        <button
                          type="button"
                          onClick={() => handleRemoveTargetPost(r)}
                          className="min-h-[40px] px-3 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove post
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleResolve(r, r.status === 'open' ? 'resolved' : 'open')}
                        className="min-h-[40px] px-3.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-medium cursor-pointer"
                      >
                        {r.status === 'open' ? 'Mark resolved' : 'Reopen'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
        Minor safeguarding: High School, University, and TVET spaces are separated by education level, and unmonitored 1-on-1 direct messages are disabled at launch. Copyright takedown contact:{' '}
        <a href={`mailto:${TAKEDOWN_EMAIL}`} className="underline font-medium text-slate-800 dark:text-slate-200">
          {TAKEDOWN_EMAIL}
        </a>
        .
      </div>
    </div>
  );
}
