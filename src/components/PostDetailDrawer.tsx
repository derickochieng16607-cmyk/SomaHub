import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Calendar,
  ExternalLink,
  Flag,
  Send,
  ThumbsUp,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  addCommentAtomic,
  checkUserReactionMarkers,
  deleteCommentAtomic,
  deletePostById,
  subscribePostComments,
} from '../lib/firestoreApi';
import {
  formatRelativeTime,
  getLevelShortLabel,
  LIMITS,
  POST_TYPE_META,
  TAKEDOWN_EMAIL,
  type CommentItem,
  type PostItem,
  type ReviewTag,
  type UserProfile,
} from '../types';
import { MediaFrame } from './MediaFrame';

interface PostDetailDrawerProps {
  post: PostItem | null;
  profile: UserProfile | null;
  emailVerified: boolean;
  isAdmin: boolean;
  isHelpful: boolean;
  isBookmarked: boolean;
  isRsvped: boolean;
  onSyncMarkers: (postId: string, markers: { helpful: boolean; rsvp: boolean }) => void;
  onClose: () => void;
  onToggleHelpful: (post: PostItem) => void;
  onToggleBookmark: (post: PostItem) => void;
  onToggleRsvp: (post: PostItem) => void;
  onPostDeleted: (postId: string) => void;
  onCommentCountDelta: (postId: string, delta: number) => void;
  onRequireAuth: () => void;
  onReport: (target: { targetType: 'post' | 'comment'; targetId: string; parentPostId?: string; targetTitle: string }) => void;
}

const REVIEW_TAGS: { value: ReviewTag; label: string }[] = [
  { value: 'general', label: 'General' },
  { value: 'clarity', label: 'Clarity' },
  { value: 'structure', label: 'Structure' },
  { value: 'citations', label: 'Citations' },
  { value: 'answer', label: 'Solution' },
];

export function PostDetailDrawer({
  post,
  profile,
  emailVerified,
  isAdmin,
  isHelpful,
  isBookmarked,
  isRsvped,
  onSyncMarkers,
  onClose,
  onToggleHelpful,
  onToggleBookmark,
  onToggleRsvp,
  onPostDeleted,
  onCommentCountDelta,
  onRequireAuth,
  onReport,
}: PostDetailDrawerProps) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentError, setCommentError] = useState('');
  const [text, setText] = useState('');
  const [reviewTag, setReviewTag] = useState<ReviewTag>('general');
  const [sending, setSending] = useState(false);
  const [deletingPost, setDeletingPost] = useState(false);

  const postId = post?.id || '';
  const uid = profile?.uid || '';

  // Real-time listener reserved strictly for the ACTIVE opened discussion thread
  useEffect(() => {
    if (!postId) {
      setComments([]);
      return;
    }
    setLoadingComments(true);
    setCommentError('');
    const unsub = subscribePostComments(
      postId,
      (items) => {
        setComments(items);
        setLoadingComments(false);
      },
      (err) => {
        setCommentError(err.message);
        setLoadingComments(false);
      }
    );
    return unsub;
  }, [postId]);

  useEffect(() => {
    if (!postId || !uid) return;
    void checkUserReactionMarkers(postId, uid).then((markers) => onSyncMarkers(postId, markers));
  }, [postId, uid, onSyncMarkers]);

  useEffect(() => {
    if (post?.type === 'peer_review') setReviewTag('clarity');
    else if (post?.type === 'question') setReviewTag('answer');
    else setReviewTag('general');
  }, [post?.id, post?.type]);

  if (!post) return null;

  const canDeletePost = Boolean(profile && (profile.uid === post.authorId || isAdmin));

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      onRequireAuth();
      return;
    }
    if (!emailVerified) {
      setCommentError('Please verify your email address before posting a reply.');
      return;
    }
    if (!text.trim()) return;
    setSending(true);
    setCommentError('');
    const draft = text;
    setText('');
    onCommentCountDelta(post.id, 1);
    try {
      await addCommentAtomic(post.id, profile, draft, reviewTag);
    } catch (err) {
      setText(draft);
      onCommentCountDelta(post.id, -1);
      setCommentError(err instanceof Error ? err.message : 'Unable to send reply.');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    onCommentCountDelta(post.id, -1);
    try {
      await deleteCommentAtomic(post.id, commentId);
    } catch (err) {
      onCommentCountDelta(post.id, 1);
      setCommentError(err instanceof Error ? err.message : 'Could not delete comment.');
    }
  };

  const handleDeletePost = async () => {
    setDeletingPost(true);
    try {
      await deletePostById(post.id);
      onPostDeleted(post.id);
      onClose();
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Could not delete post.');
    } finally {
      setDeletingPost(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={post.title}
    >
      <div className="flex-1 hidden sm:block" onClick={onClose} />
      <div className="w-full sm:max-w-xl h-full bg-white dark:bg-[#111923] border-l border-slate-200 dark:border-slate-800 flex flex-col">
        {/* Drawer header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 truncate">
            <span className="font-semibold text-[#0F766E] dark:text-teal-400">{POST_TYPE_META[post.type].singular}</span>
            <span aria-hidden="true">·</span>
            <span>{post.subject}</span>
            <span aria-hidden="true">·</span>
            <span>{getLevelShortLabel(post.educationLevel)}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onReport({ targetType: 'post', targetId: post.id, targetTitle: post.title })}
              aria-label="Report post"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-amber-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Flag className="w-4 h-4" />
            </button>
            {canDeletePost && (
              <button
                type="button"
                disabled={deletingPost}
                onClick={handleDeletePost}
                aria-label="Delete post"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close discussion"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable post + live replies */}
        <div className="flex-1 overflow-y-auto px-5 py-6 space-y-6">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-snug mb-2">
              {post.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              By <span className="font-medium text-slate-800 dark:text-slate-200">{post.authorName}</span> · {formatRelativeTime(post.createdAtMs)}
              {post.license !== 'None' && ` · ${post.license}`}
            </p>
            {post.coverImage && (
              <div className="mb-4">
                <MediaFrame src={post.coverImage} alt={post.title} />
              </div>
            )}
            <p className="text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
              {post.summary}
            </p>
          </div>

          {/* Resource / Meeting link panel */}
          {(post.resourceUrl || post.type === 'live_class' || post.type === 'opportunity') && (
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 space-y-3">
              {post.type === 'live_class' && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-700 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5 font-medium text-amber-800 dark:text-amber-300">
                    <Video className="w-4 h-4" />
                    {post.meetingPlatform}
                  </span>
                  {post.scheduledAt && (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-4 h-4" />
                      {post.scheduledAt}
                    </span>
                  )}
                </div>
              )}
              {post.type === 'opportunity' && (
                <div className="text-sm text-slate-700 dark:text-slate-300">
                  {post.organization && <span className="font-semibold">{post.organization}</span>}
                  {post.deadline && <span className="ml-2 text-slate-500">· Deadline: {post.deadline}</span>}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {post.type === 'live_class' && (
                  <button
                    type="button"
                    onClick={() => onToggleRsvp(post)}
                    className={`min-h-[42px] px-4 rounded-lg text-sm font-medium cursor-pointer transition-colors ${
                      isRsvped
                        ? 'bg-[#0F766E] text-white'
                        : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    }`}
                  >
                    {isRsvped ? 'RSVP confirmed' : 'Reserve seat'} ({post.rsvpCount})
                  </button>
                )}
                {post.resourceUrl && (
                  <a
                    href={post.resourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-[#0F766E] dark:text-teal-400 inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {post.type === 'live_class' ? 'Join external meeting' : 'Open linked resource'}
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
              </div>
              {post.type === 'note' || post.type === 'video' ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Copyright or takedown request? Contact {TAKEDOWN_EMAIL} or use the Report icon above.
                </p>
              ) : null}
            </div>
          )}

          {/* Action bar */}
          <div className="flex items-center gap-2 pb-5 border-b border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onToggleHelpful(post)}
              className={`min-h-[42px] px-4 inline-flex items-center gap-2 rounded-lg text-sm font-medium cursor-pointer ${
                isHelpful
                  ? 'bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-teal-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <ThumbsUp className={`w-4 h-4 ${isHelpful ? 'fill-current' : ''}`} />
              Helpful · <span className="tabular-nums">{post.helpfulCount}</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleBookmark(post)}
              className={`min-h-[42px] px-4 inline-flex items-center gap-2 rounded-lg text-sm font-medium cursor-pointer ${
                isBookmarked
                  ? 'bg-teal-50 dark:bg-teal-950/50 text-[#0F766E] dark:text-teal-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
              {isBookmarked ? 'Saved' : 'Save'} · <span className="tabular-nums">{post.bookmarkCount}</span>
            </button>
          </div>

          {/* Live Thread / Peer Review Comments */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {post.type === 'peer_review' ? 'Peer feedback' : 'Discussion'} ({comments.length})
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">Live thread active</span>
            </div>

            {commentError && (
              <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 p-2.5 rounded-lg">
                {commentError}
              </p>
            )}

            {loadingComments ? (
              <div className="space-y-3">
                <div className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
                <div className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
              </div>
            ) : comments.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                No replies yet. Share a constructive note, citation suggestion, or clarifying question below.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {comments.map((c) => (
                  <div key={c.id} className="py-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{c.authorName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{c.reviewTag}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeTime(c.createdAtMs)}</span>
                        {c.isFlagged && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-700 dark:text-amber-400 font-medium">Flagged</span>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onReport({
                              targetType: 'comment',
                              targetId: c.id,
                              parentPostId: post.id,
                              targetTitle: c.text.slice(0, 80),
                            })
                          }
                          aria-label="Report comment"
                          className="p-1.5 text-slate-400 hover:text-amber-700 cursor-pointer rounded"
                        >
                          <Flag className="w-3.5 h-3.5" />
                        </button>
                        {(profile?.uid === c.authorId || isAdmin) && (
                          <button
                            type="button"
                            onClick={() => handleDeleteComment(c.id)}
                            aria-label="Delete comment"
                            className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                      {c.text}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sticky reply composer */}
        <form
          onSubmit={handleSendComment}
          className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111923] shrink-0 space-y-2.5"
        >
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {REVIEW_TAGS.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setReviewTag(t.value)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  reviewTag === t.value
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              maxLength={LIMITS.commentMax}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={profile ? 'Write a respectful reply or peer feedback...' : 'Sign in to join this thread...'}
              className="flex-1 p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F766E] resize-none"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              aria-label="Send reply"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white flex items-center justify-center cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
