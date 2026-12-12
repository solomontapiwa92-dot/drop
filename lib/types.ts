export type ContentType =
  | 'video'
  | 'livestream'
  | 'podcast'
  | 'short'
  | 'article'
  | 'track';

export type PlatformId =
  | 'youtube'
  | 'twitch'
  | 'tiktok'
  | 'instagram'
  | 'x'
  | 'spotify'
  | 'apple_podcasts'
  | 'substack'
  | 'patreon'
  | 'kick'
  | 'discord'
  | 'soundcloud'
  | 'vimeo'
  | 'threads'
  | 'linkedin'
  | 'bluesky'
  | 'onlyfans'
  | 'snapchat'
  | 'facebook';

export interface CreatorPlatform {
  platformId: PlatformId;
  handle: string;
  url: string;
}

export interface CreatorProfile {
  uid: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  platforms: CreatorPlatform[];
  platformIds: PlatformId[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DropItem {
  id: string;
  creatorId: string;
  creatorUsername: string;
  creatorDisplayName: string;
  creatorAvatarUrl: string;
  title: string;
  description: string;
  platformId: PlatformId;
  contentType: ContentType;
  category: string;
  scheduledAtMs: number;
  rescheduled?: boolean;
  expectedDurationMinutes?: number;
  directUrl: string;
  hypeCount: number;
  notifyCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PollOption {
  id: string;
  label: string;
}

export interface FanPoll {
  id: string;
  creatorId: string;
  creatorUsername: string;
  creatorDisplayName: string;
  creatorAvatarUrl: string;
  question: string;
  options: PollOption[];
  voteCounts: Record<string, number>;
  totalVotes: number;
  status: 'open' | 'closed';
  closesAtMs: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPreferences {
  uid: string;
  recentSearches: string[];
  preferredPlatforms: PlatformId[];
  preferredCategories: string[];
  browserPushEnabled: boolean;
  remindersLastSeenAtMs?: number;
  updatedAt?: unknown;
}
