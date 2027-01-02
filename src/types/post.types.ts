import type { PostStatus, SupportedPlatform } from '@/lib/config/platforms';

export interface MediaItem {
  url: string;
  type: string;
  alt?: string;
}

export interface PostTargetSummary {
  id: string;
  socialAccountId: string;
  platform: string;
  platformUsername: string | null;
  platformName: string | null;
  platformStatus: string;
  externalPostId: string | null;
  externalPostUrl: string | null;
  errorMessage: string | null;
  publishedAt: Date | null;
}

export interface PostSummary {
  id: string;
  userId: string;
  content: string;
  mediaUrls: MediaItem[];
  status: PostStatus | string;
  scheduledAt: Date | null;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  targets: PostTargetSummary[];
}

export interface PaginationMeta {
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

export interface PaginatedPosts {
  posts: PostSummary[];
  pagination: PaginationMeta;
}

export interface SelectableSocialAccount {
  id: string;
  platform: string;
  platformUsername: string | null;
  platformName: string | null;
  isActive: boolean;
}

export interface CreatePostInput {
  content: string;
  mediaUrls?: MediaItem[];
  targetAccountIds?: string[];
  status?: 'draft' | 'scheduled';
  scheduledAt?: string | null;
}

export interface UpdatePostInput {
  content?: string;
  mediaUrls?: MediaItem[];
  targetAccountIds?: string[];
  status?: 'draft' | 'scheduled' | 'cancelled';
  scheduledAt?: string | null;
}

export type PostSortOption =
  | 'createdAt'
  | '-createdAt'
  | 'updatedAt'
  | '-updatedAt'
  | 'scheduledAt'
  | '-scheduledAt'
  | 'publishedAt'
  | '-publishedAt';

export interface ListPostsQuery {
  status?: PostStatus;
  platform?: SupportedPlatform;
  limit?: number;
  offset?: number;
  sort?: PostSortOption;
}
