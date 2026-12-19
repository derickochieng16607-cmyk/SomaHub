import {
  Bookmark,
  Calendar,
  ExternalLink,
  Flag,
  MessageSquare,
  ThumbsUp,
  Video,
} from 'lucide-react';
import {
  formatRelativeTime,
  getLevelShortLabel,
  POST_TYPE_META,
  type PostItem,
} from '../types';
import { MediaFrame } from './MediaFrame';

interface PostCardProps {
  post: PostItem;
  isHelpful: boolean;
  isBookmarked: boolean;
  isRsvped: boolean;
  onOpen: (post: PostItem) => void;
  onToggleHelpful: (post: PostItem) => void;
  onToggleBookmark: (post: PostItem) => void;
  onToggleRsvp: (post: PostItem) => void;
  onReport: (post: PostItem) => void;
}

export function PostCard({
  post,
  isHelpful,
  isBookmarked,
  isRsvped,
  onOpen,
  onToggleHelpful,
  onToggleBookmark,
  onToggleRsvp,
  onReport,
}: PostCardProps) {
  const typeMeta = POST_TYPE_META[post.type];

  return (
    <article className="bg-white dark:bg-[#111923] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 transition-colors hover:border-slate-300 dark:hover:border-slate-700">
      {/* Unboxed zero-pill metadata line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold text-[#0F766E] dark:text-teal-400">{typeMeta.singular}</span>
          <span aria-hidden="true">·</span>
          <span>{post.subject}</span>
          <span aria-hidden="true">·</span>
          <span>{getLevelShortLabel(post.educationLevel)}</span>
          <span aria-hidden="true">·</span>
          <span>{formatRelativeTime(post.createdAtMs)}</span>
        </div>
        <button
          type="button"
          onClick={() => onReport(post)}
          title="Report this post"
          aria-label={`Report ${post.title}`}
          className="min-h-[36px] min-w-[36px] -mr-2 flex items-center justify-center rounded-lg text-slate-400 hover:text-amber-700 dark:hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <Flag className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Main clickable body */}
      <button
        type="button"
        onClick={() => onOpen(post)}
        className="w-full text-left group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded-lg"
      >
        <h3 className="text-lg sm:text-[19px] font-semibold tracking-tight text-slate-900 dark:text-slate-100 group-hover:text-[#0F766E] dark:group-hover:text-teal-400 transition-colors leading-snug mb-2">
          {post.title}
        </h3>
        <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-3">
          {post.summary}
        </p>
      </button>

      {post.coverImage && (
        <button
          type="button"
          onClick={() => onOpen(post)}
          className="mt-4 w-full block cursor-pointer rounded-xl overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
        >
          <MediaFrame src={post.coverImage} alt={post.title} aspectClass="aspect-[16/9]" />
        </button>
      )}

      {/* Contextual inline details for Live Classes / Opportunities / E-Library */}
      {(post.type === 'live_class' || post.type === 'opportunity' || Boolean(post.resourceUrl)) && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {post.type === 'live_class' && (
              <>
                <span className="inline-flex items-center gap-1.5 font-medium text-amber-800 dark:text-amber-300">
                  <Video className="w-3.5 h-3.5" />
                  {post.meetingPlatform}
                </span>
                {post.scheduledAt && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    {post.scheduledAt}
                  </span>
                )}
              </>
            )}
            {post.type === 'opportunity' && (
              <>
                {post.organization && <span className="font-medium text-slate-800 dark:text-slate-200">{post.organization}</span>}
                {post.deadline && <span>Deadline: {post.deadline}</span>}
              </>
            )}
            {post.type !== 'live_class' && post.license && post.license !== 'None' && (
              <span>License: {post.license}</span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {post.type === 'live_class' && (
              <button
                type="button"
                onClick={() => onToggleRsvp(post)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isRsvped
                    ? 'bg-[#0F766E] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {isRsvped ? 'RSVP confirmed' : 'RSVP'} · <span className="tabular-nums">{post.rsvpCount}</span>
              </button>
            )}
            {post.resourceUrl && (
              <a
                href={post.resourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-[#0F766E] dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 py-1.5"
              >
                {post.type === 'live_class' ? 'Open meeting' : 'Open resource'}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* Footer author + optimistic actions */}
      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
          By <span className="font-medium text-slate-700 dark:text-slate-300">{post.authorName}</span>
          {post.isSeeded && <span> · Curated</span>}
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onToggleHelpful(post)}
            className={`min-h-[40px] px-2.5 inline-flex items-center gap-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              isHelpful
                ? 'text-[#0F766E] dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <ThumbsUp className={`w-3.5 h-3.5 ${isHelpful ? 'fill-current' : ''}`} />
            <span className="tabular-nums">{post.helpfulCount}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpen(post)}
            className="min-h-[40px] px-2.5 inline-flex items-center gap-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="tabular-nums">{post.commentCount}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleBookmark(post)}
            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark resource'}
            className={`min-h-[40px] px-2.5 inline-flex items-center gap-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              isBookmarked
                ? 'text-[#0F766E] dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
            <span className="tabular-nums">{post.bookmarkCount}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
