export type EducationLevel = 'high_school' | 'university' | 'tvet';

export type PostType =
  | 'note'
  | 'question'
  | 'video'
  | 'opportunity'
  | 'peer_review'
  | 'live_class';

export type Subject =
  | 'Mathematics'
  | 'Biology'
  | 'Chemistry'
  | 'Physics'
  | 'Computer Science'
  | 'Economics'
  | 'Literature'
  | 'History'
  | 'Business Studies'
  | 'Engineering'
  | 'General';

export type LicenseType =
  | 'CC-BY-4.0'
  | 'Open-License'
  | 'Original-Notes'
  | 'Fair-Use-Summary'
  | 'External-Link'
  | 'None';

export type MeetingPlatform = 'Google Meet' | 'Jitsi Meet' | 'Zoom' | 'None';

export type ReportReason = 'copyright' | 'spam' | 'harassment' | 'exam_leak';

export type ReviewTag = 'general' | 'clarity' | 'structure' | 'citations' | 'answer';

export type GoalType = 'notes' | 'helpful' | 'sessions' | 'reviews' | 'custom';

export type GoalPeriod = 'weekly' | 'monthly';

export type NavTab =
  | 'feed'
  | 'library'
  | 'classes'
  | 'reviews'
  | 'opportunities'
  | 'goals'
  | 'moderation'
  | 'support';

export const ADMIN_EMAIL = 'derickochieng16607@gmail.com';
export const TAKEDOWN_EMAIL = 'takedown@somahub.org';

export const LIMITS = {
  displayNameMax: 80,
  bioMax: 280,
  subjectsMax: 10,
  titleMin: 3,
  titleMax: 160,
  summaryMin: 10,
  summaryMax: 3000,
  urlMax: 500,
  tagsMax: 5,
  tagLenMax: 32,
  commentMax: 1500,
  reportDetailsMax: 500,
  goalTitleMax: 120,
  pageSize: 20,
} as const;

export const EDUCATION_LEVELS: { value: EducationLevel; label: string; shortLabel: string; description: string }[] = [
  {
    value: 'high_school',
    label: 'High School (KCSE / Secondary)',
    shortLabel: 'High School',
    description: 'Safeguarded secondary space for Forms 1–4 revision & notes.',
  },
  {
    value: 'university',
    label: 'University & Undergraduate',
    shortLabel: 'University',
    description: 'Degree-level research notes, peer reviews, and internships.',
  },
  {
    value: 'tvet',
    label: 'TVET & Diploma Colleges',
    shortLabel: 'TVET',
    description: 'Technical training guides, practicals, and trade attachments.',
  },
];

export const SUBJECTS: Subject[] = [
  'Mathematics',
  'Biology',
  'Chemistry',
  'Physics',
  'Computer Science',
  'Economics',
  'Literature',
  'History',
  'Business Studies',
  'Engineering',
  'General',
];

export const POST_TYPE_META: Record<PostType, { label: string; singular: string; description: string }> = {
  note: { label: 'Notes', singular: 'Note', description: 'Compressed study notes or open textbook summary' },
  question: { label: 'Questions', singular: 'Question', description: 'Academic question for peer answers' },
  video: { label: 'Videos', singular: 'Video', description: 'Open educational video lecture link' },
  opportunity: { label: 'Opportunities', singular: 'Opportunity', description: 'Scholarships, fellowships, and attachments' },
  peer_review: { label: 'Peer Review', singular: 'Peer Review', description: 'Draft essay, lab report, or summary seeking feedback' },
  live_class: { label: 'Live Classes', singular: 'Live Class', description: 'Scheduled peer teaching via Meet, Jitsi, or Zoom' },
};

export const LICENSE_OPTIONS: { value: LicenseType; label: string }[] = [
  { value: 'Original-Notes', label: 'Original Student Notes (Free to share)' },
  { value: 'CC-BY-4.0', label: 'Creative Commons CC-BY 4.0' },
  { value: 'Open-License', label: 'Open Educational Resource (OER)' },
  { value: 'Fair-Use-Summary', label: 'Fair-Use Study Summary' },
  { value: 'External-Link', label: 'External Publisher Link Only' },
  { value: 'None', label: 'Not Applicable (Question / Class)' },
];

export const REPORT_REASONS: { value: ReportReason; label: string; hint: string }[] = [
  { value: 'copyright', label: 'Copyright / Unauthorized Book', hint: 'Protected textbook or pirated PDF link' },
  { value: 'exam_leak', label: 'Exam Leak / Cheating', hint: 'Unauthorized active exam paper or answers' },
  { value: 'spam', label: 'Spam or Misleading Link', hint: 'Commercial ad, phishing, or irrelevant link' },
  { value: 'harassment', label: 'Harassment or Unsafe Content', hint: 'Abusive language or minor safety concern' },
];

export interface UserProfile {
  uid: string;
  displayName: string;
  avatarUrl: string;
  educationLevel: EducationLevel;
  subjects: string[];
  bio: string;
  role: 'student' | 'mentor' | 'moderator' | 'admin';
  badges: string[];
  isVerified: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PostItem {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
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
  coverImage: string;
  isPinned: boolean;
  isSeeded: boolean;
  helpfulCount: number;
  bookmarkCount: number;
  commentCount: number;
  rsvpCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CommentItem {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  text: string;
  reviewTag: ReviewTag;
  isFlagged: boolean;
  createdAtMs: number;
}

export interface BookmarkItem {
  postId: string;
  title: string;
  subject: Subject;
  type: PostType;
  createdAtMs: number;
}

export interface GoalItem {
  id: string;
  ownerId: string;
  title: string;
  type: GoalType;
  target: number;
  current: number;
  period: GoalPeriod;
  isPublic: boolean;
  status: 'active' | 'completed';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  type: 'helpful' | 'comment' | 'rsvp' | 'review' | 'system' | 'moderation';
  message: string;
  targetPostId: string;
  read: boolean;
  createdAtMs: number;
}

export interface ReportItem {
  id: string;
  targetType: 'post' | 'comment' | 'user';
  targetId: string;
  parentPostId: string;
  targetTitle: string;
  reporterId: string;
  reason: ReportReason;
  details: string;
  status: 'open' | 'resolved';
  resolutionNote: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface DonationItem {
  id: string;
  amount: number;
  currency: 'KES' | 'USD';
  method: 'mpesa' | 'card' | 'external';
  donorUid: string;
  reference: string;
  status: 'verified' | 'pending';
  createdAtMs: number;
}

export function sanitizeHttpsUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://')) {
    return trimmed.slice(0, LIMITS.urlMax);
  }
  return '';
}

export function formatRelativeTime(ms: number): string {
  if (!ms) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(ms).toLocaleDateString('en-KE', { month: 'short', day: 'numeric' });
}

export function getLevelShortLabel(level: EducationLevel): string {
  const found = EDUCATION_LEVELS.find((l) => l.value === level);
  return found ? found.shortLabel : level;
}
