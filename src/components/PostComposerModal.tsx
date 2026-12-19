import React, { useState } from 'react';
import { X, AlertCircle, ShieldCheck } from 'lucide-react';
import { createPost } from '../lib/firestoreApi';
import {
  EDUCATION_LEVELS,
  LICENSE_OPTIONS,
  LIMITS,
  POST_TYPE_META,
  SUBJECTS,
  TAKEDOWN_EMAIL,
  type EducationLevel,
  type LicenseType,
  type MeetingPlatform,
  type PostItem,
  type PostType,
  type Subject,
  type UserProfile,
} from '../types';

interface PostComposerModalProps {
  open: boolean;
  defaultType?: PostType;
  defaultLevel?: EducationLevel;
  profile: UserProfile;
  emailVerified: boolean;
  onClose: () => void;
  onCreated: (post: PostItem) => void;
}

export function PostComposerModal({
  open,
  defaultType = 'note',
  defaultLevel,
  profile,
  emailVerified,
  onClose,
  onCreated,
}: PostComposerModalProps) {
  const [type, setType] = useState<PostType>(defaultType);
  const [subject, setSubject] = useState<Subject>('Mathematics');
  const [educationLevel, setEducationLevel] = useState<EducationLevel>(defaultLevel || profile.educationLevel || 'university');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [resourceUrl, setResourceUrl] = useState('');
  const [license, setLicense] = useState<LicenseType>('Original-Notes');
  const [meetingPlatform, setMeetingPlatform] = useState<MeetingPlatform>('Jitsi Meet');
  const [scheduledAt, setScheduledAt] = useState('');
  const [deadline, setDeadline] = useState('');
  const [organization, setOrganization] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const isLibraryType = type === 'note' || type === 'video';
  const isClass = type === 'live_class';
  const isOpportunity = type === 'opportunity';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!emailVerified) {
      setError('Please verify your email address before publishing to the community.');
      return;
    }
    if (title.trim().length < LIMITS.titleMin) {
      setError(`Title must be at least ${LIMITS.titleMin} characters.`);
      return;
    }
    if (summary.trim().length < LIMITS.summaryMin) {
      setError(`Summary must be at least ${LIMITS.summaryMin} characters.`);
      return;
    }
    if (resourceUrl.trim() && !resourceUrl.trim().startsWith('https://')) {
      setError('Resource and meeting links must start with https://');
      return;
    }
    if (isLibraryType && !acceptedTerms) {
      setError('Please confirm your resource respects copyright and open licensing.');
      return;
    }

    setBusy(true);
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, LIMITS.tagsMax);

      const created = await createPost(profile, {
        type,
        subject,
        educationLevel,
        title,
        summary,
        resourceUrl,
        license: isLibraryType || type === 'peer_review' ? license : isOpportunity ? 'External-Link' : 'None',
        meetingPlatform: isClass ? meetingPlatform : 'None',
        scheduledAt: isClass ? scheduledAt : '',
        deadline: isOpportunity ? deadline : '',
        organization: isOpportunity || isClass ? organization : '',
        tags,
      });
      onCreated(created);
      setTitle('');
      setSummary('');
      setResourceUrl('');
      setScheduledAt('');
      setDeadline('');
      setOrganization('');
      setTagsInput('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Share a learning resource"
    >
      <div className="w-full sm:max-w-xl bg-white dark:bg-[#111923] rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Share with the community</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Links and compact notes only — no raw PDF uploads stored inside Firestore.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close composer"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm text-red-800 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Post type segmented grid */}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Post type
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(Object.keys(POST_TYPE_META) as PostType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={`min-h-[42px] px-3 py-2 text-xs font-medium rounded-lg border text-left transition-colors cursor-pointer whitespace-nowrap truncate ${
                    type === t
                      ? 'bg-[#0F766E] border-[#0F766E] text-white'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {POST_TYPE_META[t].singular}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Education space
              </label>
              <select
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value as EducationLevel)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
              >
                {EDUCATION_LEVELS.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Subject
              </label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value as Subject)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
              >
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Title ({title.length}/{LIMITS.titleMax})
            </label>
            <input
              type="text"
              required
              minLength={LIMITS.titleMin}
              maxLength={LIMITS.titleMax}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                isClass
                  ? 'Peer Session: Calculus Limits Walkthrough'
                  : isOpportunity
                  ? '2027 Undergraduate STEM Scholarship'
                  : 'Concise Organic Chemistry Functional Groups Summary'
              }
              className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {type === 'peer_review' ? 'Draft excerpt & review goals' : 'Summary / notes'} ({summary.length}/{LIMITS.summaryMax})
            </label>
            <textarea
              required
              rows={4}
              minLength={LIMITS.summaryMin}
              maxLength={LIMITS.summaryMax}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Write a clear, helpful summary or paste your concise revision notes..."
              className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F766E] resize-y"
            />
          </div>

          {isClass && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Meeting tool
                </label>
                <select
                  value={meetingPlatform}
                  onChange={(e) => setMeetingPlatform(e.target.value as MeetingPlatform)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="Jitsi Meet">Jitsi Meet</option>
                  <option value="Google Meet">Google Meet</option>
                  <option value="Zoom">Zoom</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Schedule (include timezone)
                </label>
                <input
                  type="text"
                  maxLength={64}
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  placeholder="Sat, 10:00 AM EAT"
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          {isOpportunity && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Organization
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder="Foundation / University"
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Deadline
                </label>
                <input
                  type="text"
                  maxLength={64}
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  placeholder="Mar 31, 2027"
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {isClass ? 'External meeting link (https://)' : 'Open resource / reference URL (optional, https://)'}
            </label>
            <input
              type="url"
              maxLength={LIMITS.urlMax}
              value={resourceUrl}
              onChange={(e) => setResourceUrl(e.target.value)}
              placeholder={isClass ? 'https://meet.jit.si/...' : 'https://openstax.org/...'}
              className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(isLibraryType || type === 'peer_review') && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  License / copyright
                </label>
                <select
                  value={license}
                  onChange={(e) => setLicense(e.target.value as LicenseType)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
                >
                  {LICENSE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className={isLibraryType || type === 'peer_review' ? '' : 'sm:col-span-2'}>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tags (comma-separated, max 5)
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="calculus, revision, kcse"
                className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {isLibraryType && (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
                <ShieldCheck className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                <span>
                  Only share original notes or openly licensed resources (never pirated textbooks or active exam leaks). Copyright takedown contact:{' '}
                  <a href={`mailto:${TAKEDOWN_EMAIL}`} className="underline font-medium text-slate-800 dark:text-slate-200">
                    {TAKEDOWN_EMAIL}
                  </a>
                </span>
              </div>
              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="w-4 h-4 accent-[#0F766E] rounded"
                />
                I confirm I have rights to share this material or link.
              </label>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] px-5 text-sm font-medium bg-[#0F766E] hover:bg-[#115E59] text-white rounded-xl transition-colors cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Publishing...' : 'Publish'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
