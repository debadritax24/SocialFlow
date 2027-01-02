import type { PrismaClient } from '@prisma/client';
import { AppError } from '@/lib/api/response';
import { prisma } from '@/lib/db/prisma';
import { postIdSchema } from '@/lib/validators/post.validator';
import { inngest } from '../../../inngest/client';

export interface DuePostSummary {
  id: string;
  scheduledAt: Date | null;
}

export class SchedulingService {
  constructor(
    private readonly db: PrismaClient = prisma,
    private readonly eventSender: (event: {
      name: 'post/publish.requested';
      data: { postId: string };
    }) => Promise<unknown> = (event) => inngest.send(event)
  ) {}

  async findDueScheduledPosts(
    now: Date = new Date(),
    limit: number = 100
  ): Promise<DuePostSummary[]> {
    return this.db.post.findMany({
      where: {
        status: 'scheduled',
        scheduledAt: { lte: now },
        postTargets: {
          some: {
            platformStatus: 'pending',
          },
        },
      },
      orderBy: { scheduledAt: 'asc' },
      take: limit,
      select: {
        id: true,
        scheduledAt: true,
      },
    });
  }

  async schedulePost(
    postId: string,
    userId: string,
    scheduledAtIso: string,
    actorUserId: string = userId
  ) {
    if (!actorUserId) {
      throw new AppError('UNAUTHENTICATED', 'Authentication is required');
    }
    if (userId !== actorUserId) {
      throw new AppError(
        'UNAUTHORIZED',
        'You do not have permission to schedule this post'
      );
    }

    const validPostId = postIdSchema.parse(postId);
    const scheduledAt = new Date(scheduledAtIso);
    if (Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now()) {
      throw new AppError(
        'VALIDATION_ERROR',
        'scheduledAt must be a valid future ISO datetime'
      );
    }

    const post = await this.db.post.findUnique({
      where: { id: validPostId },
      select: {
        id: true,
        userId: true,
        status: true,
        postTargets: {
          select: {
            id: true,
            socialAccount: {
              select: { isActive: true },
            },
          },
        },
      },
    });

    if (!post) {
      throw new AppError('NOT_FOUND', 'Post not found');
    }
    if (post.userId !== userId) {
      throw new AppError(
        'UNAUTHORIZED',
        'You do not have permission to schedule this post'
      );
    }
    if (post.status === 'published' || post.status === 'publishing') {
      throw new AppError(
        'CONFLICT',
        `Posts with status "${post.status}" cannot be rescheduled`
      );
    }
    if (post.postTargets.length === 0) {
      throw new AppError(
        'VALIDATION_ERROR',
        'At least one connected target account is required to schedule a post'
      );
    }
    const hasInactive = post.postTargets.some(
      (target) => !target.socialAccount.isActive
    );
    if (hasInactive) {
      throw new AppError(
        'VALIDATION_ERROR',
        'One or more target accounts are disconnected. Update targets before scheduling.'
      );
    }

    return this.db.post.update({
      where: { id: validPostId },
      data: {
        status: 'scheduled',
        scheduledAt,
      },
      select: {
        id: true,
        status: true,
        scheduledAt: true,
        updatedAt: true,
      },
    });
  }

  async triggerPublishing(postId: string): Promise<void> {
    const validPostId = postIdSchema.parse(postId);
    await this.eventSender({
      name: 'post/publish.requested',
      data: { postId: validPostId },
    });
  }
}

export const schedulingService = new SchedulingService();
