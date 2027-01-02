export interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  subscriptionPlan: string;
  timezone: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface SyncUserInput {
  clerkUserId: string;
  email: string;
  name?: string | null;
  avatarUrl?: string | null;
}

export interface UpdateUserInput {
  name?: string | null;
  avatarUrl?: string | null;
  timezone?: string;
}

export interface DashboardStats {
  totalPosts: number;
  scheduledPosts: number;
  publishedPosts: number;
  connectedAccounts: number;
}

export interface RecentPostSummary {
  id: string;
  content: string;
  status: string;
  scheduledAt: Date | null;
  publishedAt: Date | null;
  createdAt: Date;
  targets: Array<{
    id: string;
    platformStatus: string;
    platform: string;
    platformUsername: string | null;
    platformName: string | null;
  }>;
}

export interface ConnectedAccountSummary {
  id: string;
  platform: string;
  platformUserId: string;
  platformUsername: string | null;
  platformName: string | null;
  platformAvatarUrl: string | null;
  isActive: boolean;
  tokenExpiresAt: Date | null;
  createdAt: Date;
}

export interface DashboardOverview {
  stats: DashboardStats;
  recentPosts: RecentPostSummary[];
  accounts: ConnectedAccountSummary[];
}
