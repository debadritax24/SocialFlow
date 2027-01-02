import { Prisma, type PrismaClient } from '@prisma/client';
import { AppError } from '@/lib/api/response';
import { prisma } from '@/lib/db/prisma';
import {
  syncUserSchema,
  updateUserSchema,
} from '@/lib/validators/user.validator';
import type {
  DashboardOverview,
  SyncUserInput,
  UpdateUserInput,
  UserProfile,
} from '@/types/user.types';

const USER_PROFILE_SELECT = {
  id: true,
  email: true,
  name: true,
  avatarUrl: true,
  subscriptionPlan: true,
  timezone: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

const CONNECTED_ACCOUNT_SELECT = {
  id: true,
  platform: true,
  platformUserId: true,
  platformUsername: true,
  platformName: true,
  platformAvatarUrl: true,
  isActive: true,
  tokenExpiresAt: true,
  createdAt: true,
} satisfies Prisma.SocialAccountSelect;

export class UserService {
  constructor(private readonly db: PrismaClient = prisma) {}

  private assertOwnership(targetUserId: string, actorUserId: string) {
    if (!actorUserId) {
      throw new AppError('UNAUTHENTICATED', 'Authentication is required');
    }
    if (targetUserId !== actorUserId) {
      throw new AppError(
        'UNAUTHORIZED',
        'You do not have permission to access this user resource'
      );
    }
  }

  async findOrCreateUser(input: SyncUserInput): Promise<UserProfile> {
    const parsed = syncUserSchema.parse(input);

    return this.db.user.upsert({
      where: { id: parsed.clerkUserId },
      create: {
        id: parsed.clerkUserId,
        email: parsed.email,
        name: parsed.name ?? null,
        avatarUrl: parsed.avatarUrl ?? null,
      },
      update: {
        email: parsed.email,
        ...(parsed.name !== undefined ? { name: parsed.name } : {}),
        ...(parsed.avatarUrl !== undefined
          ? { avatarUrl: parsed.avatarUrl }
          : {}),
      },
      select: USER_PROFILE_SELECT,
    });
  }

  async getUserProfile(
    userId: string,
    actorUserId: string = userId
  ): Promise<UserProfile> {
    this.assertOwnership(userId, actorUserId);

    const user = await this.db.user.findUnique({
      where: { id: userId },
      select: USER_PROFILE_SELECT,
    });

    if (!user) {
      throw new AppError('NOT_FOUND', 'User profile not found');
    }

    return user;
  }

  async updateUserProfile(
    userId: string,
    data: UpdateUserInput,
    actorUserId: string = userId
  ): Promise<UserProfile> {
    this.assertOwnership(userId, actorUserId);
    const parsed = updateUserSchema.parse(data);

    const updateData: Prisma.UserUpdateInput = {
      ...(parsed.name !== undefined ? { name: parsed.name } : {}),
      ...(parsed.avatarUrl !== undefined
        ? { avatarUrl: parsed.avatarUrl }
        : {}),
      ...(parsed.timezone !== undefined ? { timezone: parsed.timezone } : {}),
    };

    try {
      return await this.db.user.update({
        where: { id: userId },
        data: updateData,
        select: USER_PROFILE_SELECT,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new AppError('NOT_FOUND', 'User profile not found');
      }
      throw error;
    }
  }

  async deleteUser(
    userId: string,
    actorUserId: string = userId
  ): Promise<void> {
    this.assertOwnership(userId, actorUserId);

    try {
      await this.db.user.delete({
        where: { id: userId },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new AppError('NOT_FOUND', 'User profile not found');
      }
      throw error;
    }
  }

  async getDashboardOverview(
    userId: string,
    actorUserId: string = userId
  ): Promise<DashboardOverview> {
    this.assertOwnership(userId, actorUserId);

    const [
      totalPosts,
      scheduledPosts,
      publishedPosts,
      connectedAccounts,
      recentPostsRaw,
      accounts,
    ] = await Promise.all([
      this.db.post.count({ where: { userId } }),
      this.db.post.count({ where: { userId, status: 'scheduled' } }),
      this.db.post.count({ where: { userId, status: 'published' } }),
      this.db.socialAccount.count({ where: { userId, isActive: true } }),
      this.db.post.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          content: true,
          status: true,
          scheduledAt: true,
          publishedAt: true,
          createdAt: true,
          postTargets: {
            select: {
              id: true,
              platformStatus: true,
              socialAccount: {
                select: {
                  platform: true,
                  platformUsername: true,
                  platformName: true,
                },
              },
            },
          },
        },
      }),
      this.db.socialAccount.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: CONNECTED_ACCOUNT_SELECT,
      }),
    ]);

    return {
      stats: {
        totalPosts,
        scheduledPosts,
        publishedPosts,
        connectedAccounts,
      },
      recentPosts: recentPostsRaw.map((post) => ({
        id: post.id,
        content: post.content,
        status: post.status,
        scheduledAt: post.scheduledAt,
        publishedAt: post.publishedAt,
        createdAt: post.createdAt,
        targets: post.postTargets.map((target) => ({
          id: target.id,
          platformStatus: target.platformStatus,
          platform: target.socialAccount.platform,
          platformUsername: target.socialAccount.platformUsername,
          platformName: target.socialAccount.platformName,
        })),
      })),
      accounts,
    };
  }
}

export const userService = new UserService();
