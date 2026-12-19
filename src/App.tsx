import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Briefcase,
  ChevronRight,
  Compass,
  FileEdit,
  HeartHandshake,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Sun,
  Video,
} from 'lucide-react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { AuthModal } from './components/AuthModal';
import { GoalsView } from './components/GoalsView';
import { MediaFrame } from './components/MediaFrame';
import { ModerationView } from './components/ModerationView';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { PostCard } from './components/PostCard';
import { PostComposerModal } from './components/PostComposerModal';
import { PostDetailDrawer } from './components/PostDetailDrawer';
import { ReportModal } from './components/ReportModal';
import { SupportView } from './components/SupportView';
import { useAuth } from './context/AuthContext';
import { GENERATED_IMAGES } from './data/seedPosts';
import {
  checkIsSeeded,
  fetchPostsPage,
  fetchUserBookmarks,
  seedStarterLibrary,
  toggleBookmarkAtomic,
  toggleHelpfulAtomic,
  toggleRsvpAtomic,
} from './lib/firestoreApi';
import {
  EDUCATION_LEVELS,
  POST_TYPE_META,
  SUBJECTS,
  TAKEDOWN_EMAIL,
  type EducationLevel,
  type NavTab,
  type PostItem,
  type PostType,
  type Subject,
} from './types';

export default function App() {
  const { authReady, user, profile, isAdmin, logout, resendVerificationEmail, refreshProfile } = useAuth();

  const [tab, setTab] = useState<NavTab>('feed');
  const [levelFilter, setLevelFilter] = useState<EducationLevel | 'all'>('all');
  const [subjectFilter, setSubjectFilter] = useState<Subject | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<PostType | 'all'>('all');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('somahub_theme') === 'dark';
    } catch {
      return false;
    }
  });

  // Feed pagination state (NO global onSnapshot!)
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [feedError, setFeedError] = useState('');
  const [isSeeded, setIsSeeded] = useState<boolean | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Per-user reaction states
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [helpfulIds, setHelpfulIds] = useState<Set<string>>(new Set());
  const [rsvpIds, setRsvpIds] = useState<Set<string>>(new Set());

  // Modals & drawers
  const [authOpen, setAuthOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerDefaultType, setComposerDefaultType] = useState<PostType>('note');
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    targetType: 'post' | 'comment' | 'user';
    targetId: string;
    parentPostId?: string;
    targetTitle: string;
  } | null>(null);

  // Feedback toast
  const [toast, setToast] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 3200);
  }, []);

  // Theme sync
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('somahub_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  // Initial paginated fetch (max 20 posts, one-time read)
  const loadInitialFeed = useCallback(async () => {
    setLoadingFeed(true);
    setFeedError('');
    try {
      const [page, seededFlag] = await Promise.all([fetchPostsPage(null), checkIsSeeded()]);
      setPosts(page.posts);
      setLastDoc(page.lastDoc);
      setHasMore(page.hasMore);
      setIsSeeded(seededFlag || page.posts.length > 0);
    } catch (err) {
      setFeedError(err instanceof Error ? err.message : 'Unable to load the community feed right now.');
    } finally {
      setLoadingFeed(false);
    }
  }, []);

  useEffect(() => {
    void loadInitialFeed();
  }, [loadInitialFeed]);

  // Load user's saved bookmarks in a single bounded query when signed in
  useEffect(() => {
    if (!authReady || !user) {
      setBookmarkedIds(new Set());
      setHelpfulIds(new Set());
      setRsvpIds(new Set());
      return;
    }
    let active = true;
    fetchUserBookmarks(user.uid)
      .then((list) => {
        if (active) setBookmarkedIds(new Set(list.map((b) => b.postId)));
      })
      .catch(() => {
        // non-fatal
      });
    return () => {
      active = false;
    };
  }, [authReady, user?.uid]);

  const handleLoadMore = async () => {
    if (!lastDoc || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await fetchPostsPage(lastDoc);
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...page.posts.filter((p) => !seen.has(p.id))];
      });
      setLastDoc(page.lastDoc);
      setHasMore(page.hasMore);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load more posts.');
    } finally {
      setLoadingMore(false);
    }
  };

  const handleSeedStarter = async () => {
    if (!profile || !user) {
      setAuthOpen(true);
      return;
    }
    if (!user.emailVerified) {
      showToast('Please verify your email first before seeding starter resources.');
      return;
    }
    setSeeding(true);
    try {
      const count = await seedStarterLibrary(profile);
      await loadInitialFeed();
      showToast(count > 0 ? `Loaded ${count} starter resources.` : 'Starter library was already populated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not seed starter library.');
    } finally {
      setSeeding(false);
    }
  };

  // Filtered view derived from paginated feed
  const filteredPosts = useMemo(() => {
    return posts.filter((p) => {
      if (levelFilter !== 'all' && p.educationLevel !== levelFilter) return false;
      if (subjectFilter !== 'all' && p.subject !== subjectFilter) return false;

      if (tab === 'library') {
        if (p.type !== 'note' && p.type !== 'video' && !p.resourceUrl) return false;
      } else if (tab === 'classes') {
        if (p.type !== 'live_class') return false;
      } else if (tab === 'reviews') {
        if (p.type !== 'peer_review') return false;
      } else if (tab === 'opportunities') {
        if (p.type !== 'opportunity') return false;
      } else if (tab === 'feed' && typeFilter !== 'all') {
        if (p.type !== typeFilter) return false;
      }
      return true;
    });
  }, [posts, levelFilter, subjectFilter, tab, typeFilter]);

  const upcomingClass = useMemo(
    () => posts.find((p) => p.type === 'live_class') || null,
    [posts]
  );

  const activePost = useMemo(
    () => (activePostId ? posts.find((p) => p.id === activePostId) || null : null),
    [activePostId, posts]
  );

  // Optimistic actions with rollback on failure
  const handleToggleHelpful = async (post: PostItem) => {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    if (!user.emailVerified) {
      showToast('Please verify your email to mark posts helpful.');
      return;
    }
    const currently = helpfulIds.has(post.id);
    const nextDelta = currently ? -1 : 1;

    setHelpfulIds((prev) => {
      const next = new Set(prev);
      if (currently) next.delete(post.id);
      else next.add(post.id);
      return next;
    });
    setPosts((prev) =>
      prev.map((p) => (p.id === post.id ? { ...p, helpfulCount: Math.max(0, p.helpfulCount + nextDelta) } : p))
    );

    try {
      await toggleHelpfulAtomic(post.id, user.uid, currently);
    } catch {
      // Roll back optimistic state
      setHelpfulIds((prev) => {
        const next = new Set(prev);
        if (currently) next.add(post.id);
        else next.delete(post.id);
        return next;
      });
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, helpfulCount: Math.max(0, p.helpfulCount - nextDelta) } : p))
      );
      showToast('Could not update helpful vote. Synced state restored.');
    }
  };

  const handleToggleBookmark = async (post: PostItem) => {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    if (!user.emailVerified) {
      showToast('Please verify your email to bookmark resources.');
      return;
    }
    const currently = bookmarkedIds.has(post.id);
    const nextDelta = currently ? -1 : 1;

    setBookmarkedIds((prev) => {
      const next = new Set(prev);
      if (currently) next.delete(post.id);
      else next.add(post.id);
      return next;
    });
    setPosts((prev) =>
      prev.map((p) => (p.id === post.id ? { ...p, bookmarkCount: Math.max(0, p.bookmarkCount + nextDelta) } : p))
    );

    try {
      await toggleBookmarkAtomic(post, user.uid, currently);
      showToast(currently ? 'Removed from bookmarks.' : 'Saved to your bookmarks.');
    } catch {
      setBookmarkedIds((prev) => {
        const next = new Set(prev);
        if (currently) next.add(post.id);
        else next.delete(post.id);
        return next;
      });
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, bookmarkCount: Math.max(0, p.bookmarkCount - nextDelta) } : p))
      );
      showToast('Could not update bookmark. Synced state restored.');
    }
  };

  const handleToggleRsvp = async (post: PostItem) => {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    if (!user.emailVerified) {
      showToast('Please verify your email to RSVP for live classes.');
      return;
    }
    const currently = rsvpIds.has(post.id);
    const nextDelta = currently ? -1 : 1;

    setRsvpIds((prev) => {
      const next = new Set(prev);
      if (currently) next.delete(post.id);
      else next.add(post.id);
      return next;
    });
    setPosts((prev) =>
      prev.map((p) => (p.id === post.id ? { ...p, rsvpCount: Math.max(0, p.rsvpCount + nextDelta) } : p))
    );

    try {
      await toggleRsvpAtomic(post.id, user.uid, currently);
      showToast(currently ? 'RSVP cancelled.' : 'Seat reserved! Meeting link is ready on the card.');
    } catch {
      setRsvpIds((prev) => {
        const next = new Set(prev);
        if (currently) next.add(post.id);
        else next.delete(post.id);
        return next;
      });
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, rsvpCount: Math.max(0, p.rsvpCount - nextDelta) } : p))
      );
      showToast('Could not update RSVP.');
    }
  };

  const handleSyncMarkers = useCallback((postId: string, markers: { helpful: boolean; rsvp: boolean }) => {
    setHelpfulIds((prev) => {
      const next = new Set(prev);
      if (markers.helpful) next.add(postId);
      else next.delete(postId);
      return next;
    });
    setRsvpIds((prev) => {
      const next = new Set(prev);
      if (markers.rsvp) next.add(postId);
      else next.delete(postId);
      return next;
    });
  }, []);

  const openComposerFor = (defaultType: PostType) => {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    setComposerDefaultType(defaultType);
    setComposerOpen(true);
  };

  const handleOpenReport = (target: {
    targetType: 'post' | 'comment' | 'user';
    targetId: string;
    parentPostId?: string;
    targetTitle: string;
  }) => {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    setReportTarget(target);
  };

  const isFeedLikeTab =
    tab === 'feed' || tab === 'library' || tab === 'classes' || tab === 'reviews' || tab === 'opportunities';

  const topNavItems: { id: NavTab; label: string }[] = [
    { id: 'feed', label: 'Feed' },
    { id: 'library', label: 'Library' },
    { id: 'classes', label: 'Classes' },
    { id: 'reviews', label: 'Reviews' },
    { id: 'support', label: 'Support' },
  ];

  const railNavItems: { id: NavTab; label: string; icon: typeof Compass }[] = [
    { id: 'feed', label: 'Social Feed', icon: Compass },
    { id: 'library', label: 'E-Library', icon: BookOpen },
    { id: 'classes', label: 'Live Classes', icon: Video },
    { id: 'reviews', label: 'Peer Review', icon: FileEdit },
    { id: 'opportunities', label: 'Opportunities', icon: Briefcase },
    { id: 'goals', label: 'My Goals', icon: Award },
    { id: 'moderation', label: isAdmin ? 'Moderation Queue' : 'My Reports', icon: ShieldAlert },
    { id: 'support', label: 'Support SomaHub', icon: HeartHandshake },
  ];

  const mobileTabs: { id: NavTab; label: string; icon: typeof Compass }[] = [
    { id: 'feed', label: 'Feed', icon: Compass },
    { id: 'library', label: 'Library', icon: BookOpen },
    { id: 'classes', label: 'Classes', icon: Video },
    { id: 'goals', label: 'Goals', icon: Award },
    { id: 'support', label: 'Support', icon: HeartHandshake },
  ];

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#0B1117] text-slate-900 dark:text-slate-100 pb-20 md:pb-12">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/90 dark:bg-[#0B1117]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand wordmark */}
          <button
            type="button"
            onClick={() => {
              setTab('feed');
              setTypeFilter('all');
            }}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            SomaHub
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
            {topNavItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                  tab === item.id
                    ? 'text-slate-900 dark:text-slate-100 border-[#0F766E] dark:border-teal-400'
                    : 'border-transparent hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => (user ? openComposerFor(tab === 'classes' ? 'live_class' : tab === 'reviews' ? 'peer_review' : tab === 'opportunities' ? 'opportunity' : 'note') : setAuthOpen(true))}
              className="min-h-[40px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {user ? (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Share post</span>
                </>
              ) : (
                <span>Sign in</span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Workspace */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 flex items-start gap-7">
        {/* Desktop Left Rail */}
        <aside className="hidden lg:flex flex-col w-56 shrink-0 sticky top-24 space-y-6">
          {/* Education Level Space Switcher */}
          <div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2 px-2">
              Education Space
            </div>
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => setLevelFilter('all')}
                className={`w-full min-h-[38px] px-2.5 rounded-lg text-left text-sm transition-colors cursor-pointer ${
                  levelFilter === 'all'
                    ? 'bg-slate-200/70 dark:bg-slate-800 font-semibold text-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                }`}
              >
                All spaces
              </button>
              {EDUCATION_LEVELS.map((lvl) => (
                <button
                  key={lvl.value}
                  type="button"
                  onClick={() => setLevelFilter(lvl.value)}
                  className={`w-full min-h-[38px] px-2.5 rounded-lg text-left text-sm transition-colors cursor-pointer ${
                    levelFilter === lvl.value
                      ? 'bg-slate-200/70 dark:bg-slate-800 font-semibold text-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                  }`}
                >
                  {lvl.shortLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Sections */}
          <nav className="space-y-0.5" aria-label="Workspace navigation">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2 px-2">
              Sections
            </div>
            {railNavItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full min-h-[40px] px-2.5 rounded-lg flex items-center gap-2.5 text-sm transition-colors cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#111923] text-[#0F766E] dark:text-teal-400 font-semibold border border-slate-200 dark:border-slate-800'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Utilities */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-1">
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="w-full min-h-[40px] px-2.5 rounded-lg flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              <span>Notifications</span>
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              className="w-full min-h-[40px] px-2.5 rounded-lg flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>{darkMode ? 'Light mode' : 'Dark mode'}</span>
            </button>
            {user && (
              <div className="pt-2">
                <div className="px-2.5 text-xs text-slate-500 dark:text-slate-400 truncate mb-1">
                  {profile?.displayName || user.displayName || 'Learner'}
                </div>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="w-full min-h-[38px] px-2.5 rounded-lg flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign out</span>
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Center Main Column */}
        <main className="flex-1 min-w-0 space-y-5">
          {/* Email verification notice if email/password unverified */}
          {user && !user.emailVerified && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-900 dark:text-amber-200">
              <span>Verify your email address to publish posts, bookmark, RSVP, or submit reports.</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void resendVerificationEmail().then(() => showToast('Verification email sent.'));
                  }}
                  className="min-h-[38px] px-3 rounded-lg bg-amber-700 text-white text-xs font-medium cursor-pointer"
                >
                  Resend email
                </button>
                <button
                  type="button"
                  onClick={() => void refreshProfile()}
                  className="min-h-[38px] px-3 rounded-lg border border-amber-400 dark:border-amber-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh
                </button>
              </div>
            </div>
          )}

          {/* Mobile inline utility bar (keeps sticky header clean & <=15% cap) */}
          <div className="flex lg:hidden items-center justify-between gap-2 overflow-x-auto no-scrollbar pb-1">
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setTab('reviews')}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium whitespace-nowrap border cursor-pointer ${
                  tab === 'reviews'
                    ? 'bg-[#0F766E] border-[#0F766E] text-white'
                    : 'bg-white dark:bg-[#111923] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Reviews
              </button>
              <button
                type="button"
                onClick={() => setTab('opportunities')}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium whitespace-nowrap border cursor-pointer ${
                  tab === 'opportunities'
                    ? 'bg-[#0F766E] border-[#0F766E] text-white'
                    : 'bg-white dark:bg-[#111923] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Opportunities
              </button>
              <button
                type="button"
                onClick={() => setTab('moderation')}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium whitespace-nowrap border cursor-pointer ${
                  tab === 'moderation'
                    ? 'bg-[#0F766E] border-[#0F766E] text-white'
                    : 'bg-white dark:bg-[#111923] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Safety
              </button>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setNotifOpen(true)}
                aria-label="Open notifications"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <Bell className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setDarkMode((v) => !v)}
                aria-label="Toggle dark mode"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {tab === 'goals' && (
            <GoalsView
              profile={profile}
              emailVerified={Boolean(user?.emailVerified)}
              onRequireAuth={() => setAuthOpen(true)}
              onOpenBookmarkPost={(pid) => setActivePostId(pid)}
            />
          )}

          {tab === 'moderation' && (
            <ModerationView
              profile={profile}
              isAdmin={isAdmin}
              onRequireAuth={() => setAuthOpen(true)}
              onOpenPostById={(pid) => setActivePostId(pid)}
              onPostRemoved={(pid) => setPosts((prev) => prev.filter((p) => p.id !== pid))}
            />
          )}

          {tab === 'support' && <SupportView />}

          {isFeedLikeTab && (
            <>
              {/* Editorial Hero on Social Feed */}
              {tab === 'feed' && (
                <section className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-900 text-white">
                  <MediaFrame
                    src={GENERATED_IMAGES.hero}
                    alt="Kenyan students collaborating in a bright modern library"
                    aspectClass="aspect-[16/9] sm:aspect-[21/9]"
                    className="rounded-none"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/15 flex flex-col justify-end p-5 sm:p-8">
                    <h1 className="text-2xl sm:text-4xl font-bold tracking-tight leading-tight max-w-xl [text-wrap:balance]">
                      Learn together without paywalls
                    </h1>
                    <p className="text-sm sm:text-[15px] text-slate-200 mt-2 max-w-xl">
                      Subject-based notes, open E-Library links, peer document reviews, and live study sessions separated safely by education level.
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5 mt-4">
                      <button
                        type="button"
                        onClick={() => openComposerFor('note')}
                        className="min-h-[42px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-medium transition-colors cursor-pointer"
                      >
                        Share a note
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('library')}
                        className="min-h-[42px] px-4 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white text-sm font-medium transition-colors cursor-pointer"
                      >
                        Browse E-Library
                      </button>
                    </div>
                  </div>
                </section>
              )}

              {/* Focused Header for Library / Classes / Reviews / Opportunities */}
              {tab === 'library' && (
                <section className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-2">
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                    Open E-Library
                  </h1>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Organized by subject folders using compact notes and openly licensed external links (no raw PDFs stored in Firestore). Takedown contact:{' '}
                    <a href={`mailto:${TAKEDOWN_EMAIL}`} className="underline">
                      {TAKEDOWN_EMAIL}
                    </a>
                    .
                  </p>
                </section>
              )}

              {tab === 'classes' && (
                <section className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                      Peer Teaching &amp; Live Classes
                    </h1>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      RSVPs and schedules live here; sessions run reliably on Google Meet, Jitsi Meet, or Zoom.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openComposerFor('live_class')}
                    className="min-h-[42px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-medium cursor-pointer shrink-0"
                  >
                    Schedule session
                  </button>
                </section>
              )}

              {tab === 'reviews' && (
                <section className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                      Peer Document Review
                    </h1>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Open any draft to leave live structured feedback tagged by Clarity, Structure, or Citations.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openComposerFor('peer_review')}
                    className="min-h-[42px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-medium cursor-pointer shrink-0"
                  >
                    Request review
                  </button>
                </section>
              )}

              {tab === 'opportunities' && (
                <section className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                      Scholarships &amp; Opportunities
                    </h1>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Community-curated bursaries, fellowships, and student attachments. Verify deadlines on official sites.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openComposerFor('opportunity')}
                    className="min-h-[42px] px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-medium cursor-pointer shrink-0"
                  >
                    Post opportunity
                  </button>
                </section>
              )}

              {/* Filters bar (functional buttons/selects) */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {tab === 'feed' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setTypeFilter('all')}
                        className={`min-h-[38px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          typeFilter === 'all'
                            ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                            : 'bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        All types
                      </button>
                      {(Object.keys(POST_TYPE_META) as PostType[]).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setTypeFilter(t)}
                          className={`min-h-[38px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                            typeFilter === t
                              ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                              : 'bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {POST_TYPE_META[t].label}
                        </button>
                      ))}
                    </>
                  )}
                  {tab !== 'feed' && (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Showing <span className="tabular-nums font-medium">{filteredPosts.length}</span>{' '}
                      {filteredPosts.length === 1 ? 'item' : 'items'}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <select
                    aria-label="Filter by education space"
                    value={levelFilter}
                    onChange={(e) => setLevelFilter(e.target.value as EducationLevel | 'all')}
                    className="lg:hidden h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111923] text-xs text-slate-700 dark:text-slate-200"
                  >
                    <option value="all">All spaces</option>
                    {EDUCATION_LEVELS.map((l) => (
                      <option key={l.value} value={l.value}>
                        {l.shortLabel}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Filter by subject"
                    value={subjectFilter}
                    onChange={(e) => setSubjectFilter(e.target.value as Subject | 'all')}
                    className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111923] text-xs text-slate-700 dark:text-slate-200"
                  >
                    <option value="all">All subjects</option>
                    {SUBJECTS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Error state */}
              {feedError && (
                <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm text-red-800 dark:text-red-300">
                  {feedError}
                </div>
              )}

              {/* Skeletons on initial load */}
              {loadingFeed ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((k) => (
                    <div
                      key={k}
                      className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3"
                    >
                      <div className="h-3 w-40 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
                      <div className="h-6 w-3/4 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
                      <div className="h-12 w-full rounded bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
                    </div>
                  ))}
                </div>
              ) : posts.length === 0 && isSeeded === false ? (
                <div className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
                  <Sparkles className="w-8 h-8 mx-auto text-[#0F766E] dark:text-teal-400" />
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    Populate the starter learning library
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                    Your live Firestore database is provisioned and ready. Load 10 curated starter resources (notes, live classes, peer review drafts, videos, and opportunities) once so learners never land on an empty feed.
                  </p>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeedStarter}
                    className="min-h-[46px] px-6 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-medium cursor-pointer disabled:opacity-60"
                  >
                    {seeding
                      ? 'Seeding starter library...'
                      : user
                      ? 'Load 10 starter resources'
                      : 'Sign in & load starter resources'}
                  </button>
                </div>
              ) : filteredPosts.length === 0 ? (
                <div className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    No matching posts in this view
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Try clearing the subject or education level filter, or publish the first item here.
                  </p>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setLevelFilter('all');
                        setSubjectFilter('all');
                        setTypeFilter('all');
                      }}
                      className="min-h-[40px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      Clear filters
                    </button>
                    <button
                      type="button"
                      onClick={() => openComposerFor(tab === 'classes' ? 'live_class' : tab === 'reviews' ? 'peer_review' : tab === 'opportunities' ? 'opportunity' : 'note')}
                      className="min-h-[40px] px-4 rounded-xl bg-[#0F766E] text-white text-xs font-medium cursor-pointer"
                    >
                      Share post
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredPosts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      isHelpful={helpfulIds.has(post.id)}
                      isBookmarked={bookmarkedIds.has(post.id)}
                      isRsvped={rsvpIds.has(post.id)}
                      onOpen={(p) => setActivePostId(p.id)}
                      onToggleHelpful={handleToggleHelpful}
                      onToggleBookmark={handleToggleBookmark}
                      onToggleRsvp={handleToggleRsvp}
                      onReport={(p) =>
                        handleOpenReport({
                          targetType: 'post',
                          targetId: p.id,
                          targetTitle: p.title,
                        })
                      }
                    />
                  ))}

                  {hasMore && (
                    <div className="pt-2 flex justify-center">
                      <button
                        type="button"
                        disabled={loadingMore}
                        onClick={handleLoadMore}
                        className="min-h-[44px] px-6 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111923] text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                      >
                        {loadingMore ? 'Loading next 20...' : 'Load more posts'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </main>

        {/* Desktop Right Rail */}
        <aside className="hidden xl:block w-72 shrink-0 sticky top-24 space-y-5">
          {/* Subject Folder Quick Index */}
          <div className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Subject Folders</h2>
            <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800/70">
              {SUBJECTS.slice(0, 7).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setTab('library');
                    setSubjectFilter(s);
                  }}
                  className="py-2 flex items-center justify-between text-left text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-[#0F766E] dark:hover:text-teal-400 cursor-pointer"
                >
                  <span>{s}</span>
                  <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                </button>
              ))}
            </div>
          </div>

          {/* Upcoming Peer Class Highlight */}
          {upcomingClass && (
            <div className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="text-xs font-semibold text-amber-800 dark:text-amber-300">Next Live Class</div>
              <button
                type="button"
                onClick={() => setActivePostId(upcomingClass.id)}
                className="text-left text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-[#0F766E] dark:hover:text-teal-400 leading-snug cursor-pointer"
              >
                {upcomingClass.title}
              </button>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {upcomingClass.meetingPlatform}
                {upcomingClass.scheduledAt ? ` · ${upcomingClass.scheduledAt}` : ''}
              </p>
              <button
                type="button"
                onClick={() => handleToggleRsvp(upcomingClass)}
                className={`w-full min-h-[38px] rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  rsvpIds.has(upcomingClass.id)
                    ? 'bg-[#0F766E] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {rsvpIds.has(upcomingClass.id) ? 'Seat reserved' : 'RSVP now'} · <span className="tabular-nums">{upcomingClass.rsvpCount}</span>
              </button>
            </div>
          )}

          {/* Free Core / Voluntary Support Card */}
          <div className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Always free for students</h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              SomaHub is sustained by transparent voluntary donations via M-Pesa and Paystack rather than paywalls.
            </p>
            <button
              type="button"
              onClick={() => setTab('support')}
              className="w-full min-h-[38px] rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              View cost breakdown
            </button>
          </div>
        </aside>
      </div>

      {/* Fixed Mobile Bottom Tab Bar (Thumb Zone) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-[#0B1117]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center"
        aria-label="Mobile navigation"
      >
        {mobileTabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                active ? 'text-[#0F766E] dark:text-teal-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium tracking-tight">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals & Drawers */}
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />

      {profile && (
        <PostComposerModal
          open={composerOpen}
          defaultType={composerDefaultType}
          defaultLevel={levelFilter === 'all' ? profile.educationLevel : levelFilter}
          profile={profile}
          emailVerified={Boolean(user?.emailVerified)}
          onClose={() => setComposerOpen(false)}
          onCreated={(created) => {
            setPosts((prev) => [created, ...prev]);
            setIsSeeded(true);
            showToast('Published to the community feed.');
          }}
        />
      )}

      <PostDetailDrawer
        post={activePost}
        profile={profile}
        emailVerified={Boolean(user?.emailVerified)}
        isAdmin={isAdmin}
        isHelpful={activePost ? helpfulIds.has(activePost.id) : false}
        isBookmarked={activePost ? bookmarkedIds.has(activePost.id) : false}
        isRsvped={activePost ? rsvpIds.has(activePost.id) : false}
        onSyncMarkers={handleSyncMarkers}
        onClose={() => setActivePostId(null)}
        onToggleHelpful={handleToggleHelpful}
        onToggleBookmark={handleToggleBookmark}
        onToggleRsvp={handleToggleRsvp}
        onPostDeleted={(pid) => {
          setPosts((prev) => prev.filter((p) => p.id !== pid));
          showToast('Post deleted.');
        }}
        onCommentCountDelta={(pid, delta) => {
          setPosts((prev) =>
            prev.map((p) => (p.id === pid ? { ...p, commentCount: Math.max(0, p.commentCount + delta) } : p))
          );
        }}
        onRequireAuth={() => setAuthOpen(true)}
        onReport={handleOpenReport}
      />

      <NotificationsDrawer
        open={notifOpen}
        uid={user?.uid || null}
        onClose={() => setNotifOpen(false)}
        onRequireAuth={() => setAuthOpen(true)}
      />

      {user && (
        <ReportModal
          target={reportTarget}
          reporterId={user.uid}
          emailVerified={user.emailVerified}
          onClose={() => setReportTarget(null)}
        />
      )}

      {/* Subtle transient feedback toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
