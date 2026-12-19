import {
  collection,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { STARTER_POSTS } from '../data/seedPosts';
import {
  LIMITS,
  sanitizeHttpsUrl,
  type BookmarkItem,
  type CommentItem,
  type DonationItem,
  type EducationLevel,
  type GoalItem,
  type GoalPeriod,
  type GoalType,
  type LicenseType,
  type MeetingPlatform,
  type NotificationItem,
  type PostItem,
  type PostType,
  type ReportItem,
  type ReportReason,
  type ReviewTag,
  type Subject,
  type UserProfile,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'seconds' in val && typeof (val as { seconds: number }).seconds === 'number') {
    return (val as { seconds: number }).seconds * 1000;
  }
  return Date.now();
}

function mapPost(id: string, data: DocumentData): PostItem {
  return {
    id,
    authorId: String(data.authorId || ''),
    authorName: String(data.authorName || 'Learner'),
    authorAvatar: String(data.authorAvatar || ''),
    type: (data.type || 'note') as PostType,
    subject: (data.subject || 'General') as Subject,
    educationLevel: (data.educationLevel || 'university') as EducationLevel,
    title: String(data.title || ''),
    summary: String(data.summary || ''),
    resourceUrl: String(data.resourceUrl || ''),
    license: (data.license || 'None') as LicenseType,
    meetingPlatform: (data.meetingPlatform || 'None') as MeetingPlatform,
    scheduledAt: String(data.scheduledAt || ''),
    deadline: String(data.deadline || ''),
    organization: String(data.organization || ''),
    tags: Array.isArray(data.tags) ? data.tags.slice(0, LIMITS.tagsMax).map(String) : [],
    coverImage: String(data.coverImage || ''),
    isPinned: Boolean(data.isPinned),
    isSeeded: Boolean(data.isSeeded),
    helpfulCount: typeof data.helpfulCount === 'number' ? data.helpfulCount : 0,
    bookmarkCount: typeof data.bookmarkCount === 'number' ? data.bookmarkCount : 0,
    commentCount: typeof data.commentCount === 'number' ? data.commentCount : 0,
    rsvpCount: typeof data.rsvpCount === 'number' ? data.rsvpCount : 0,
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export interface PostsPageResult {
  posts: PostItem[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

/**
 * Paginated one-time feed read (strictly <= 20 docs per request, no global onSnapshot).
 * Orders by createdAt desc + documentId desc for deterministic cursor pagination.
 */
export async function fetchPostsPage(
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<PostsPageResult> {
  const path = 'posts';
  try {
    const baseConstraints = [
      orderBy('createdAt', 'desc'),
      orderBy(documentId(), 'desc'),
      limit(LIMITS.pageSize),
    ];
    const q = cursor
      ? query(collection(db, path), ...baseConstraints, startAfter(cursor))
      : query(collection(db, path), ...baseConstraints);

    const snap = await getDocs(q);
    const posts = snap.docs.map((d) => mapPost(d.id, d.data()));
    return {
      posts,
      lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
      hasMore: snap.docs.length === LIMITS.pageSize,
    };
  } catch (error) {
    // Fallback if composite index on (createdAt, __name__) isn't ready yet
    if (error instanceof Error && error.message.toLowerCase().includes('index')) {
      try {
        const q = cursor
          ? query(collection(db, path), orderBy('createdAt', 'desc'), startAfter(cursor), limit(LIMITS.pageSize))
          : query(collection(db, path), orderBy('createdAt', 'desc'), limit(LIMITS.pageSize));
        const snap = await getDocs(q);
        const posts = snap.docs.map((d) => mapPost(d.id, d.data()));
        return {
          posts,
          lastDoc: snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null,
          hasMore: snap.docs.length === LIMITS.pageSize,
        };
      } catch (inner) {
        handleFirestoreError(inner, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function checkIsSeeded(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'meta', 'seeded'));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function seedStarterLibrary(profile: UserProfile): Promise<number> {
  const path = 'meta/seeded';
  try {
    const sentinelRef = doc(db, 'meta', 'seeded');
    const existing = await getDoc(sentinelRef);
    if (existing.exists()) return 0;

    const batch = writeBatch(db);
    STARTER_POSTS.forEach((tpl) => {
      const postRef = doc(db, 'posts', tpl.id);
      batch.set(postRef, {
        authorId: profile.uid,
        authorName: profile.displayName.slice(0, LIMITS.displayNameMax),
        authorAvatar: sanitizeHttpsUrl(profile.avatarUrl),
        type: tpl.type,
        subject: tpl.subject,
        educationLevel: tpl.educationLevel,
        title: tpl.title.slice(0, LIMITS.titleMax),
        summary: tpl.summary.slice(0, LIMITS.summaryMax),
        resourceUrl: sanitizeHttpsUrl(tpl.resourceUrl),
        license: tpl.license,
        meetingPlatform: tpl.meetingPlatform,
        scheduledAt: tpl.scheduledAt.slice(0, 64),
        deadline: tpl.deadline.slice(0, 64),
        organization: tpl.organization.slice(0, 120),
        tags: tpl.tags.slice(0, LIMITS.tagsMax),
        coverImage: tpl.coverImage,
        isPinned: false,
        isSeeded: true,
        helpfulCount: 0,
        bookmarkCount: 0,
        commentCount: 0,
        rsvpCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    batch.set(sentinelRef, {
      seeded: true,
      seededBy: profile.uid,
      seededAt: serverTimestamp(),
    });

    await batch.commit();
    return STARTER_POSTS.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface CreatePostInput {
  type: PostType;
  subject: Subject;
  educationLevel: EducationLevel;
  title: string;
  summary: string;
  resourceUrl: string;
  license: LicenseType;
  meetingPlatform: MeetingPlatform;
  scheduledAt: string;
  deadline: string;
  organization: string;
  tags: string[];
}

export async function createPost(profile: UserProfile, input: CreatePostInput): Promise<PostItem> {
  const cleanId = `p_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `posts/${cleanId}`;
  try {
    const safeTags = input.tags
      .map((t) => t.trim().toLowerCase().slice(0, LIMITS.tagLenMax))
      .filter(Boolean)
      .slice(0, LIMITS.tagsMax);

    const payload = {
      authorId: profile.uid,
      authorName: profile.displayName.slice(0, LIMITS.displayNameMax) || 'Learner',
      authorAvatar: sanitizeHttpsUrl(profile.avatarUrl),
      type: input.type,
      subject: input.subject,
      educationLevel: input.educationLevel,
      title: input.title.trim().slice(0, LIMITS.titleMax),
      summary: input.summary.trim().slice(0, LIMITS.summaryMax),
      resourceUrl: sanitizeHttpsUrl(input.resourceUrl),
      license: input.license,
      meetingPlatform: input.meetingPlatform,
      scheduledAt: input.scheduledAt.trim().slice(0, 64),
      deadline: input.deadline.trim().slice(0, 64),
      organization: input.organization.trim().slice(0, 120),
      tags: safeTags,
      coverImage: '',
      isPinned: false,
      isSeeded: false,
      helpfulCount: 0,
      bookmarkCount: 0,
      commentCount: 0,
      rsvpCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'posts', cleanId), payload);

    return {
      ...payload,
      id: cleanId,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePostById(postId: string): Promise<void> {
  const path = `posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function toggleHelpfulAtomic(
  postId: string,
  uid: string,
  currentlyHelpful: boolean
): Promise<void> {
  const path = `posts/${postId}/helpful/${uid}`;
  try {
    const batch = writeBatch(db);
    const markerRef = doc(db, 'posts', postId, 'helpful', uid);
    const postRef = doc(db, 'posts', postId);
    if (currentlyHelpful) {
      batch.delete(markerRef);
      batch.update(postRef, { helpfulCount: increment(-1) });
    } else {
      batch.set(markerRef, { uid, createdAt: serverTimestamp() });
      batch.update(postRef, { helpfulCount: increment(1) });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleBookmarkAtomic(
  post: PostItem,
  uid: string,
  currentlyBookmarked: boolean
): Promise<void> {
  const path = `users/${uid}/bookmarks/${post.id}`;
  try {
    const batch = writeBatch(db);
    const bmRef = doc(db, 'users', uid, 'bookmarks', post.id);
    const postRef = doc(db, 'posts', post.id);
    if (currentlyBookmarked) {
      batch.delete(bmRef);
      batch.update(postRef, { bookmarkCount: increment(-1) });
    } else {
      batch.set(bmRef, {
        postId: post.id,
        title: post.title.slice(0, LIMITS.titleMax),
        subject: post.subject,
        type: post.type,
        createdAt: serverTimestamp(),
      });
      batch.update(postRef, { bookmarkCount: increment(1) });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleRsvpAtomic(
  postId: string,
  uid: string,
  currentlyRsvped: boolean
): Promise<void> {
  const path = `posts/${postId}/rsvps/${uid}`;
  try {
    const batch = writeBatch(db);
    const rsvpRef = doc(db, 'posts', postId, 'rsvps', uid);
    const postRef = doc(db, 'posts', postId);
    if (currentlyRsvped) {
      batch.delete(rsvpRef);
      batch.update(postRef, { rsvpCount: increment(-1) });
    } else {
      batch.set(rsvpRef, { uid, createdAt: serverTimestamp() });
      batch.update(postRef, { rsvpCount: increment(1) });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function checkUserReactionMarkers(
  postId: string,
  uid: string
): Promise<{ helpful: boolean; rsvp: boolean }> {
  try {
    const [hSnap, rSnap] = await Promise.all([
      getDoc(doc(db, 'posts', postId, 'helpful', uid)),
      getDoc(doc(db, 'posts', postId, 'rsvps', uid)),
    ]);
    return { helpful: hSnap.exists(), rsvp: rSnap.exists() };
  } catch {
    return { helpful: false, rsvp: false };
  }
}

export async function fetchUserBookmarks(uid: string): Promise<BookmarkItem[]> {
  const path = `users/${uid}/bookmarks`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        postId: String(data.postId || d.id),
        title: String(data.title || ''),
        subject: (data.subject || 'General') as Subject,
        type: (data.type || 'note') as PostType,
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Real-time listener reserved strictly for the ACTIVE opened discussion thread.
 */
export function subscribePostComments(
  postId: string,
  onData: (comments: CommentItem[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `posts/${postId}/comments`;
  const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          authorId: String(data.authorId || ''),
          authorName: String(data.authorName || 'Learner'),
          authorAvatar: String(data.authorAvatar || ''),
          text: String(data.text || ''),
          reviewTag: (data.reviewTag || 'general') as ReviewTag,
          isFlagged: Boolean(data.isFlagged),
          createdAtMs: toMillis(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function addCommentAtomic(
  postId: string,
  profile: UserProfile,
  text: string,
  reviewTag: ReviewTag
): Promise<void> {
  const commentId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `posts/${postId}/comments/${commentId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'posts', postId, 'comments', commentId), {
      authorId: profile.uid,
      authorName: profile.displayName.slice(0, LIMITS.displayNameMax) || 'Learner',
      authorAvatar: sanitizeHttpsUrl(profile.avatarUrl),
      text: text.trim().slice(0, LIMITS.commentMax),
      reviewTag,
      isFlagged: false,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'posts', postId), {
      commentCount: increment(1),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCommentAtomic(postId: string, commentId: string): Promise<void> {
  const path = `posts/${postId}/comments/${commentId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'posts', postId, 'comments', commentId));
    batch.update(doc(db, 'posts', postId), {
      commentCount: increment(-1),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function flagComment(postId: string, commentId: string, flagged: boolean): Promise<void> {
  const path = `posts/${postId}/comments/${commentId}`;
  try {
    await updateDoc(doc(db, 'posts', postId, 'comments', commentId), { isFlagged: flagged });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------
// Moderation Reports
// ---------------------------------------------------------
export async function submitReport(input: {
  targetType: 'post' | 'comment' | 'user';
  targetId: string;
  parentPostId?: string;
  targetTitle: string;
  reporterId: string;
  reason: ReportReason;
  details: string;
}): Promise<string> {
  const reportId = `r_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `reports/${reportId}`;
  try {
    await setDoc(doc(db, 'reports', reportId), {
      targetType: input.targetType,
      targetId: input.targetId.slice(0, 128),
      parentPostId: (input.parentPostId || '').slice(0, 128),
      targetTitle: input.targetTitle.slice(0, 200),
      reporterId: input.reporterId,
      reason: input.reason,
      details: input.details.trim().slice(0, LIMITS.reportDetailsMax),
      status: 'open',
      resolutionNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return reportId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchReports(isAdmin: boolean, uid: string): Promise<ReportItem[]> {
  const path = 'reports';
  try {
    const q = isAdmin
      ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(40))
      : query(collection(db, path), where('reporterId', '==', uid), limit(25));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        targetType: (data.targetType || 'post') as 'post' | 'comment' | 'user',
        targetId: String(data.targetId || ''),
        parentPostId: String(data.parentPostId || ''),
        targetTitle: String(data.targetTitle || ''),
        reporterId: String(data.reporterId || ''),
        reason: (data.reason || 'spam') as ReportReason,
        details: String(data.details || ''),
        status: (data.status || 'open') as 'open' | 'resolved',
        resolutionNote: String(data.resolutionNote || ''),
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
    return items.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateReportStatus(
  reportId: string,
  status: 'open' | 'resolved',
  resolutionNote: string
): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      resolutionNote: resolutionNote.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------
// Opt-In Private Goals
// ---------------------------------------------------------
export async function fetchUserGoals(uid: string): Promise<GoalItem[]> {
  const path = `users/${uid}/goals`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        title: String(data.title || ''),
        type: (data.type || 'custom') as GoalType,
        target: typeof data.target === 'number' ? data.target : 1,
        current: typeof data.current === 'number' ? data.current : 0,
        period: (data.period || 'weekly') as GoalPeriod,
        isPublic: Boolean(data.isPublic),
        status: (data.status || 'active') as 'active' | 'completed',
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createGoal(
  uid: string,
  input: { title: string; type: GoalType; target: number; period: GoalPeriod; isPublic: boolean }
): Promise<GoalItem> {
  const goalId = `g_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `users/${uid}/goals/${goalId}`;
  try {
    const safeTarget = Math.min(500, Math.max(1, Math.round(input.target)));
    await setDoc(doc(db, 'users', uid, 'goals', goalId), {
      ownerId: uid,
      title: input.title.trim().slice(0, LIMITS.goalTitleMax),
      type: input.type,
      target: safeTarget,
      current: 0,
      period: input.period,
      isPublic: Boolean(input.isPublic),
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: goalId,
      ownerId: uid,
      title: input.title.trim().slice(0, LIMITS.goalTitleMax),
      type: input.type,
      target: safeTarget,
      current: 0,
      period: input.period,
      isPublic: Boolean(input.isPublic),
      status: 'active',
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateGoalProgress(
  uid: string,
  goal: GoalItem,
  nextCurrent: number
): Promise<void> {
  const path = `users/${uid}/goals/${goal.id}`;
  try {
    const clamped = Math.min(500, Math.max(0, Math.round(nextCurrent)));
    const status = clamped >= goal.target ? 'completed' : 'active';
    await updateDoc(doc(db, 'users', uid, 'goals', goal.id), {
      current: clamped,
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGoal(uid: string, goalId: string): Promise<void> {
  const path = `users/${uid}/goals/${goalId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'goals', goalId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------
// In-App Notifications (limit 20 only when bell opens)
// ---------------------------------------------------------
export async function fetchNotifications(uid: string): Promise<NotificationItem[]> {
  const path = `users/${uid}/notifications`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        recipientId: String(data.recipientId || uid),
        type: (data.type || 'system') as NotificationItem['type'],
        message: String(data.message || ''),
        targetPostId: String(data.targetPostId || ''),
        read: Boolean(data.read),
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function markNotificationRead(uid: string, notifId: string): Promise<void> {
  const path = `users/${uid}/notifications/${notifId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'notifications', notifId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createSelfNotification(
  uid: string,
  type: NotificationItem['type'],
  message: string,
  targetPostId = ''
): Promise<void> {
  const notifId = `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'users', uid, 'notifications', notifId), {
      recipientId: uid,
      type,
      message: message.slice(0, 300),
      targetPostId: targetPostId.slice(0, 128),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking activity notification
  }
}

// ---------------------------------------------------------
// Verified Donations (Read-only from client!)
// ---------------------------------------------------------
export async function fetchVerifiedDonations(): Promise<DonationItem[]> {
  const path = 'donations';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'verified'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          amount: typeof data.amount === 'number' ? data.amount : 0,
          currency: (data.currency === 'USD' ? 'USD' : 'KES') as 'KES' | 'USD',
          method: (data.method || 'mpesa') as 'mpesa' | 'card' | 'external',
          donorUid: String(data.donorUid || 'anonymous'),
          reference: String(data.reference || ''),
          status: (data.status || 'verified') as 'verified' | 'pending',
          createdAtMs: toMillis(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
