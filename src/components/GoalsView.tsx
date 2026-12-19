import React, { useEffect, useState } from 'react';
import {
  Award,
  Bookmark,
  CheckCircle2,
  Lock,
  Minus,
  Plus,
  Shield,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createGoal,
  deleteGoal,
  fetchUserBookmarks,
  fetchUserGoals,
  updateGoalProgress,
} from '../lib/firestoreApi';
import {
  EDUCATION_LEVELS,
  LIMITS,
  POST_TYPE_META,
  SUBJECTS,
  type BookmarkItem,
  type EducationLevel,
  type GoalItem,
  type GoalPeriod,
  type GoalType,
  type UserProfile,
} from '../types';

interface GoalsViewProps {
  profile: UserProfile | null;
  emailVerified: boolean;
  onRequireAuth: () => void;
  onOpenBookmarkPost: (postId: string) => void;
}

const GOAL_TYPES: { value: GoalType; label: string }[] = [
  { value: 'notes', label: 'Revision notes read' },
  { value: 'helpful', label: 'Peers helped' },
  { value: 'sessions', label: 'Live sessions attended' },
  { value: 'reviews', label: 'Drafts peer-reviewed' },
  { value: 'custom', label: 'Custom study target' },
];

export function GoalsView({ profile, emailVerified, onRequireAuth, onOpenBookmarkPost }: GoalsViewProps) {
  const { updateUserProfile } = useAuth();
  const [goals, setGoals] = useState<GoalItem[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // New goal form
  const [title, setTitle] = useState('');
  const [type, setType] = useState<GoalType>('notes');
  const [target, setTarget] = useState(3);
  const [period, setPeriod] = useState<GoalPeriod>('weekly');
  const [isPublic, setIsPublic] = useState(false);
  const [savingGoal, setSavingGoal] = useState(false);

  // Profile editor
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [educationLevel, setEducationLevel] = useState<EducationLevel>(profile?.educationLevel || 'university');
  const [bio, setBio] = useState(profile?.bio || '');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(profile?.subjects || []);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setEducationLevel(profile.educationLevel);
    setBio(profile.bio);
    setSelectedSubjects(profile.subjects);
  }, [profile]);

  useEffect(() => {
    if (!profile) return;
    let active = true;
    setLoading(true);
    Promise.all([fetchUserGoals(profile.uid), fetchUserBookmarks(profile.uid)])
      .then(([gList, bList]) => {
        if (!active) return;
        setGoals(gList);
        setBookmarks(bList);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load personal goals.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile?.uid]);

  if (!profile) {
    return (
      <div className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
        <Lock className="w-8 h-8 mx-auto text-[#0F766E] dark:text-teal-400" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Private Opt-In Goals &amp; Profile</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
          Sign in to set optional weekly or monthly learning goals, view your saved E-Library bookmarks, and customize your education space. Goals are strictly private by default.
        </p>
        <button
          type="button"
          onClick={onRequireAuth}
          className="min-h-[44px] px-6 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-medium cursor-pointer"
        >
          Sign in to continue
        </button>
      </div>
    );
  }

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!emailVerified) {
      setError('Verify your email first to save personal goals.');
      return;
    }
    if (title.trim().length < 2) return;
    setSavingGoal(true);
    try {
      const created = await createGoal(profile.uid, { title, type, target, period, isPublic });
      setGoals((prev) => [created, ...prev]);
      setTitle('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create goal.');
    } finally {
      setSavingGoal(false);
    }
  };

  const handleStep = async (goal: GoalItem, delta: number) => {
    const nextCurrent = Math.max(0, Math.min(goal.target, goal.current + delta));
    if (nextCurrent === goal.current) return;
    const prevGoals = goals;
    setGoals((cur) =>
      cur.map((g) =>
        g.id === goal.id
          ? { ...g, current: nextCurrent, status: nextCurrent >= g.target ? 'completed' : 'active' }
          : g
      )
    );
    try {
      await updateGoalProgress(profile.uid, goal, nextCurrent);
    } catch (err) {
      setGoals(prevGoals);
      setError(err instanceof Error ? err.message : 'Could not update progress.');
    }
  };

  const handleDeleteGoal = async (goalId: string) => {
    const prev = goals;
    setGoals((cur) => cur.filter((g) => g.id !== goalId));
    try {
      await deleteGoal(profile.uid, goalId);
    } catch (err) {
      setGoals(prev);
      setError(err instanceof Error ? err.message : 'Could not remove goal.');
    }
  };

  const toggleSubject = (subj: string) => {
    setSelectedSubjects((prev) => {
      if (prev.includes(subj)) return prev.filter((s) => s !== subj);
      if (prev.length >= LIMITS.subjectsMax) return prev;
      return [...prev, subj];
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaved(false);
    setSavingProfile(true);
    try {
      await updateUserProfile({
        displayName,
        educationLevel,
        subjects: selectedSubjects,
        bio,
      });
      setProfileSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            My Goals &amp; Profile
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Opt-in targets remain private by default. Badges and verification are server-locked against tampering.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm text-red-800 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Server-locked badges panel */}
      <section className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[#0F766E] dark:text-teal-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Verified Contributor Badges</h2>
          </div>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
            <Shield className="w-3.5 h-3.5" />
            Server-locked
          </span>
        </div>
        {profile.badges.length === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            No server-verified badges yet. Badges such as <span className="font-medium text-slate-800 dark:text-slate-200">Supporter</span>,{' '}
            <span className="font-medium text-slate-800 dark:text-slate-200">Peer Mentor</span>, and{' '}
            <span className="font-medium text-slate-800 dark:text-slate-200">Top Reviewer</span> can only be granted by trusted backend verification — never by client browsers.
          </p>
        ) : (
          <div className="flex flex-wrap gap-3 text-sm font-medium text-[#0F766E] dark:text-teal-300">
            {profile.badges.map((b) => (
              <span key={b} className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                {b}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Personal Opt-in Goals */}
      <section className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Personal Study Targets</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Track weekly or monthly habits at your own pace without public leaderboards or burnout.
          </p>
        </div>

        <form onSubmit={handleCreateGoal} className="grid grid-cols-1 sm:grid-cols-12 gap-3 pb-5 border-b border-slate-100 dark:border-slate-800">
          <input
            type="text"
            required
            maxLength={LIMITS.goalTitleMax}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Complete 4 Calculus integration notes"
            className="sm:col-span-5 h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
          />
          <select
            value={type}
            onChange={(e) => setType(e.target.value as GoalType)}
            className="sm:col-span-3 h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
          >
            {GOAL_TYPES.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            max={500}
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            aria-label="Goal target count"
            className="sm:col-span-2 h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm tabular-nums text-slate-900 dark:text-slate-100"
          />
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as GoalPeriod)}
            className="sm:col-span-2 h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
          >
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
          <div className="sm:col-span-12 flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="w-4 h-4 accent-[#0F766E] rounded"
              />
              Allow future public summary (default off / private)
            </label>
            <button
              type="submit"
              disabled={savingGoal}
              className="min-h-[42px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {savingGoal ? 'Adding...' : 'Add goal'}
            </button>
          </div>
        </form>

        {loading ? (
          <div className="space-y-3">
            <div className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
            <div className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
          </div>
        ) : goals.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-2">
            No goals added yet. Goals are completely optional.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {goals.map((g) => {
              const pct = Math.min(100, Math.round((g.current / Math.max(1, g.target)) * 100));
              return (
                <div key={g.id} className="py-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{g.title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {g.period} · {g.isPublic ? 'Summary opt-in' : 'Private'} · {g.status === 'completed' ? 'Completed' : 'In progress'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStep(g, -1)}
                        aria-label="Decrease progress"
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-xs font-mono tabular-nums px-2 text-slate-800 dark:text-slate-200">
                        {g.current}/{g.target}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleStep(g, 1)}
                        aria-label="Increase progress"
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteGoal(g.id)}
                        aria-label="Delete goal"
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 cursor-pointer ml-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#0F766E] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Saved Bookmarks */}
      <section className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Bookmark className="w-5 h-5 text-[#0F766E] dark:text-teal-400" />
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Saved Bookmarks ({bookmarks.length})</h2>
        </div>
        {bookmarks.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Bookmark revision notes, videos, or opportunities in the feed to keep them handy here.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {bookmarks.map((bm) => (
              <button
                key={bm.postId}
                type="button"
                onClick={() => onOpenBookmarkPost(bm.postId)}
                className="w-full py-3 flex items-center justify-between gap-3 text-left hover:text-[#0F766E] dark:hover:text-teal-400 cursor-pointer"
              >
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{bm.title}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {POST_TYPE_META[bm.type].singular} · {bm.subject}
                  </div>
                </div>
                <span className="text-xs text-[#0F766E] dark:text-teal-400 shrink-0">Open</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Public Profile Settings */}
      <section className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1">Learner Profile</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Your email address is kept strictly isolated in a private subcollection and never shown publicly.
        </p>
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Display name</label>
              <input
                type="text"
                maxLength={LIMITS.displayNameMax}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Primary education space</label>
              <select
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value as EducationLevel)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
              >
                {EDUCATION_LEVELS.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Short bio ({bio.length}/{LIMITS.bioMax})
            </label>
            <textarea
              rows={2}
              maxLength={LIMITS.bioMax}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Share what you're studying or reviewing this term..."
              className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Focus subjects ({selectedSubjects.length}/{LIMITS.subjectsMax})
            </label>
            <div className="flex flex-wrap gap-2">
              {SUBJECTS.map((s) => {
                const active = selectedSubjects.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggleSubject(s)}
                    className={`min-h-[36px] px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0F766E] border-[#0F766E] text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            {profileSaved ? (
              <span className="text-xs font-medium text-[#0F766E] dark:text-teal-400">Profile saved</span>
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={savingProfile}
              className="min-h-[42px] px-5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save profile'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
