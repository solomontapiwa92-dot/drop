import type { ContentType, PlatformId } from './types';

// Constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const USERNAME_PATTERN = /^[a-z0-9_]+$/;
export const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 30;
export const DISPLAY_NAME_MAX = 60;
export const BIO_MAX = 280;
export const AVATAR_URL_MAX = 500;
export const CREATOR_AVATAR_MAX = 60000;
export const HANDLE_MAX = 80;
export const URL_MAX = 300;
export const TITLE_MIN = 2;
export const TITLE_MAX = 120;
export const DESCRIPTION_MAX = 400;
export const CATEGORY_MAX = 40;
export const POLL_QUESTION_MIN = 3;
export const POLL_QUESTION_MAX = 160;
export const POLL_OPTION_MAX = 80;
export const DURATION_MIN_MINUTES = 1;
export const DURATION_MAX_MINUTES = 2880;
export const LIVE_GRACE_MINUTES = 10;

export function getLivestreamEndMs(drop: {
  contentType: ContentType;
  scheduledAtMs: number;
  expectedDurationMinutes?: number;
}): number {
  const durationMins =
    drop.expectedDurationMinutes && drop.expectedDurationMinutes > 0
      ? drop.expectedDurationMinutes
      : 60;
  return drop.scheduledAtMs + (durationMins + LIVE_GRACE_MINUTES) * 60 * 1000;
}

export function isLivestreamEnded(
  drop: {
    contentType: ContentType;
    scheduledAtMs: number;
    expectedDurationMinutes?: number;
  },
  nowMs: number = Date.now()
): boolean {
  return drop.contentType === 'livestream' && nowMs > getLivestreamEndMs(drop);
}

export const ALLOWED_CONTENT_TYPES: { id: ContentType; label: string }[] = [
  { id: 'video', label: 'Video' },
  { id: 'livestream', label: 'Live Stream' },
  { id: 'podcast', label: 'Podcast' },
  { id: 'short', label: 'Short / Reel' },
  { id: 'article', label: 'Article / Issue' },
  { id: 'track', label: 'Music Track' },
];

export const DROP_CATEGORIES = [
  'Music & Audio',
  'Tech & Design',
  'Gaming',
  'Film & Video',
  'Art & Illustration',
  'Culture & Writing',
  'Education',
] as const;

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@/, '')
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, USERNAME_MAX);
}

export function validateUsername(username: string): string | null {
  if (username.length < USERNAME_MIN) {
    return `Username must be at least ${USERNAME_MIN} characters.`;
  }
  if (username.length > USERNAME_MAX) {
    return `Username must be at most ${USERNAME_MAX} characters.`;
  }
  if (!USERNAME_PATTERN.test(username)) {
    return 'Use only lowercase letters, numbers, and underscores.';
  }
  return null;
}

export function sanitizeHttpUrl(raw: string): string {
  const trimmed = raw.trim().slice(0, URL_MAX);
  if (!trimmed) return '';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `https://${trimmed}`.slice(0, URL_MAX);
}

export function sanitizeCreatorAvatar(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:image/')) {
    if (trimmed.length > CREATOR_AVATAR_MAX) {
      throw new Error('Uploaded profile picture is too large. Please choose a smaller image.');
    }
    if (!/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
      throw new Error('Unsupported image format. Please upload a PNG, JPG, or WebP photo.');
    }
    return trimmed;
  }
  if (trimmed.startsWith('/images/')) {
    return trimmed.slice(0, AVATAR_URL_MAX);
  }
  return sanitizeHttpUrl(trimmed).slice(0, AVATAR_URL_MAX);
}

export function clampString(raw: string, max: number): string {
  return raw.trim().slice(0, max);
}

export function isAllowedPlatformId(id: string): id is PlatformId {
  return [
    'youtube',
    'twitch',
    'tiktok',
    'instagram',
    'x',
    'spotify',
    'apple_podcasts',
    'substack',
    'patreon',
    'kick',
    'discord',
    'soundcloud',
    'vimeo',
    'threads',
    'linkedin',
    'bluesky',
    'onlyfans',
    'snapchat',
    'facebook',
  ].includes(id);
}
