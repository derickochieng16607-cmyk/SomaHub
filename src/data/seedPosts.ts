import type { EducationLevel, LicenseType, MeetingPlatform, PostType, Subject } from '../types';

export interface SeedPostTemplate {
  id: string;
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
}

export const GENERATED_IMAGES = {
  hero: '/src/assets/images/hero_study_community_1797664799075.jpg',
  library: '/src/assets/images/library_open_books_1797664799491.jpg',
  peerTeaching: '/src/assets/images/peer_teaching_session_1797664799449.jpg',
  campus: '/src/assets/images/opportunities_campus_1797664799781.jpg',
} as const;

export const STARTER_POSTS: SeedPostTemplate[] = [
  {
    id: 'seed-calc-integration-notes',
    type: 'note',
    subject: 'Mathematics',
    educationLevel: 'university',
    title: 'Integration Techniques & Substitution Quick Reference',
    summary:
      'Compact 4-part summary covering u-substitution, integration by parts (LIATE rule), trigonometric identities, and partial fractions. Includes worked check steps for common sign mistakes found in Year 1 Calculus exams. Free to reuse and adapt for study circles.',
    resourceUrl: 'https://openstax.org/details/books/calculus-volume-2',
    license: 'CC-BY-4.0',
    meetingPlatform: 'None',
    scheduledAt: '',
    deadline: '',
    organization: '',
    tags: ['calculus', 'integration', 'notes'],
    coverImage: GENERATED_IMAGES.library,
    isPinned: true,
  },
  {
    id: 'seed-kcse-genetics-summary',
    type: 'note',
    subject: 'Biology',
    educationLevel: 'high_school',
    title: 'Form 4 Genetics & Inheritance Structured Revision Guide',
    summary:
      'Clear walkthrough of monohybrid crosses, sex-linked traits, incomplete dominance, and mutation types aligned with the Kenyan secondary curriculum. Organized as concise bullet comparisons to review in under 20 minutes without downloading heavy PDFs.',
    resourceUrl: 'https://openstax.org/details/books/concepts-biology',
    license: 'Original-Notes',
    meetingPlatform: 'None',
    scheduledAt: '',
    deadline: '',
    organization: '',
    tags: ['kcse', 'genetics', 'biology'],
    coverImage: '',
    isPinned: false,
  },
  {
    id: 'seed-live-linear-algebra',
    type: 'live_class',
    subject: 'Mathematics',
    educationLevel: 'university',
    title: 'Peer Session: Eigenvalues, Eigenvectors & Matrix Intuition',
    summary:
      'Live 60-minute whiteboard walkthrough hosted on Jitsi Meet. We will visualize scaling directions, derive characteristic polynomials step by step, and solve three practice problems together. RSVP to reserve a spot and receive the meeting link above.',
    resourceUrl: 'https://meet.jit.si/SomaHub-LinearAlgebra-StudyCircle',
    license: 'None',
    meetingPlatform: 'Jitsi Meet',
    scheduledAt: 'Saturday, 10:00 AM EAT',
    deadline: '',
    organization: 'SomaHub Peer Mentors',
    tags: ['linear-algebra', 'live-class'],
    coverImage: GENERATED_IMAGES.peerTeaching,
    isPinned: false,
  },
  {
    id: 'seed-opp-east-africa-fellowship',
    type: 'opportunity',
    subject: 'General',
    educationLevel: 'university',
    title: 'Open Scholarship & Undergraduate Research Directory (2027)',
    summary:
      'Curated list of verified regional bursaries, Mastercard Foundation partner portals, and paid STEM summer research fellowships open to East African undergraduates. Always double-check deadlines directly on the official organization site before applying.',
    resourceUrl: 'https://mastercardfdn.org/en/what-we-do/our-programs/mastercard-foundation-scholars-program/',
    license: 'External-Link',
    meetingPlatform: 'None',
    scheduledAt: '',
    deadline: 'Mar 31, 2027',
    organization: 'Verified Community Board',
    tags: ['scholarships', 'fellowships'],
    coverImage: GENERATED_IMAGES.campus,
    isPinned: false,
  },
  {
    id: 'seed-peer-review-essay',
    type: 'peer_review',
    subject: 'Economics',
    educationLevel: 'university',
    title: 'Draft Review: Mobile Money & Smallholder Market Access in Kenya',
    summary:
      'Looking for structured feedback on my 1,800-word development economics term paper introduction and literature synthesis. Specifically need notes on argument clarity, section transitions, and whether my APA citations properly contrast macro vs household-level evidence.',
    resourceUrl: '',
    license: 'Original-Notes',
    meetingPlatform: 'None',
    scheduledAt: '',
    deadline: '',
    organization: '',
    tags: ['peer-review', 'economics', 'writing'],
    coverImage: '',
    isPinned: false,
  },
  {
    id: 'seed-video-circuits-intro',
    type: 'video',
    subject: 'Engineering',
    educationLevel: 'tvet',
    title: 'OHM’s Law, Kirchhoff Loops & Breadboard Safety Walkthrough',
    summary:
      'Recommended open educational lecture series for Diploma Electrical & Electronics learners preparing for practical lab assessments. Covers multimeter ranges, common short-circuit hazards, and reading resistor color bands quickly under bench lighting.',
    resourceUrl: 'https://www.khanacademy.org/science/electrical-engineering/ee-circuit-analysis-topic',
    license: 'Open-License',
    meetingPlatform: 'None',
    scheduledAt: '',
    deadline: '',
    organization: 'Khan Academy OER',
    tags: ['circuits', 'tvet', 'practicals'],
    coverImage: '',
    isPinned: false,
  },
  {
    id: 'seed-question-organic-mechanisms',
    type: 'question',
    subject: 'Chemistry',
    educationLevel: 'high_school',
    title: 'How do you quickly distinguish alkenes from alkanes in lab tests?',
    summary:
      'In revision papers we sometimes see bromine water and sometimes acidified potassium manganate(VII). When writing observation + conclusion marks, what exact color changes do examiners expect so we do not lose partial credit?',
    resourceUrl: '',
    license: 'None',
    meetingPlatform: 'None',
    scheduledAt: '',
    deadline: '',
    organization: '',
    tags: ['chemistry', 'revision', 'lab'],
    coverImage: '',
    isPinned: false,
  },
  {
    id: 'seed-live-kcse-physics',
    type: 'live_class',
    subject: 'Physics',
    educationLevel: 'high_school',
    title: 'High School Study Room: Optics, Mirrors & Ray Diagram Practice',
    summary:
      'Open Google Meet peer coaching session focused on curved mirror magnification formulas, sign conventions, and sketching clean ray diagrams for Paper 2. Bring graph paper and a ruler. No recording required; safe moderated learning room.',
    resourceUrl: 'https://meet.google.com/',
    license: 'None',
    meetingPlatform: 'Google Meet',
    scheduledAt: 'Sunday, 4:00 PM EAT',
    deadline: '',
    organization: 'Secondary Peer Circle',
    tags: ['physics', 'optics', 'kcse'],
    coverImage: '',
    isPinned: false,
  },
  {
    id: 'seed-note-web-security-basics',
    type: 'note',
    subject: 'Computer Science',
    educationLevel: 'tvet',
    title: 'Practical Checklist: Securing Small Web Apps on Free Tiers',
    summary:
      'Concise guide covering environment variable hygiene, least-privilege database rules, pagination cursors to protect daily free-tier read quotas, and why payment verification webhooks must always run on trusted servers instead of client browsers.',
    resourceUrl: 'https://owasp.org/www-project-top-ten/',
    license: 'CC-BY-4.0',
    meetingPlatform: 'None',
    scheduledAt: '',
    deadline: '',
    organization: '',
    tags: ['security', 'web', 'firebase'],
    coverImage: '',
    isPinned: false,
  },
  {
    id: 'seed-peer-review-literature',
    type: 'peer_review',
    subject: 'Literature',
    educationLevel: 'high_school',
    title: 'Essay Draft: Symbolism & Resilience in Set-Book Themes',
    summary:
      'Drafted a three-paragraph body section analyzing how minor characters reinforce the central theme of accountability. Would appreciate calm, constructive peer feedback on topic sentence precision and weaving shorter textual quotes smoothly.',
    resourceUrl: '',
    license: 'Original-Notes',
    meetingPlatform: 'None',
    scheduledAt: '',
    deadline: '',
    organization: '',
    tags: ['literature', 'essay-review'],
    coverImage: '',
    isPinned: false,
  },
];
