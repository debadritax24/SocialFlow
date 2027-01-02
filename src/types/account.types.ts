import type { SupportedPlatform } from '@/lib/config/platforms';

export type ConnectionStatus =
  | 'connected'
  | 'expiring_soon'
  | 'expired'
  | 'disconnected';

export interface SocialAccountSummary {
  id: string;
  platform: SupportedPlatform | string;
  platformUserId: string;
  platformUsername: string | null;
  platformName: string | null;
  platformAvatarUrl: string | null;
  scope: string | null;
  isActive: boolean;
  tokenExpiresAt: Date | null;
  connectionStatus: ConnectionStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConnectAccountInput {
  platform: SupportedPlatform;
  platformUserId: string;
  platformUsername?: string | null;
  platformName?: string | null;
  platformAvatarUrl?: string | null;
  accessToken: string;
  refreshToken?: string | null;
  tokenExpiresAt?: Date | null;
  scope?: string | null;
}

export interface UpdateAccountMetadataInput {
  platformUsername?: string | null;
  platformName?: string | null;
  platformAvatarUrl?: string | null;
}

export interface ListAccountsQuery {
  platform?: SupportedPlatform;
  active?: boolean;
}
