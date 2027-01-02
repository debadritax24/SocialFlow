import { Prisma, type PrismaClient } from '@prisma/client';
import { AppError } from '@/lib/api/response';
import {
  EDITABLE_POST_STATUSES,
  validateContentForPlatforms,
  type PostStatus,
} from '@/lib/config/platforms';
import { prisma } from '@/lib/db/prisma';
import {
  createPostSchema,
  listPostsQuerySchema,
  postIdSchema,
  updatePostSchema,
} from '@/lib/validators/post.validator';
import type {
  CreatePostInput,
  ListPostsQuery,
  MediaItem,
  PaginatedPosts,
  PostSortOption,
  PostSummary,
  SelectableSocialAccount,
  UpdatePostInput,
} from '@/types/post.types';

const POST_SUMMARY_SELECT = {
  id: true,
  userId: true,
  content: true,
  mediaUrls: true,
  status: true,
  scheduledAt: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  postTargets: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      socialAccountId: true,
      platformStatus: true,
      externalPostId: true,
      externalPostUrl: true,
      errorMessage: true,
      publishedAt: true,
      socialAccount: {
        select: {
          platform: true,
          platformUsername: true,
          platformName: true,
        },
      },
    },
  },
} satisfies Prisma.PostSelect;

type RawPostSummary = Prisma.PostGetPayload<{
  select: typeof POST_SUMMARY_SELECT;
}>;

function mapMediaUrls(value: Prisma.JsonValue): MediaItem[] {
  if (!Array.isArray(value)) return [];
  const items: MediaItem[] = [];
  for (const item of value) {
    if (
      typeof item === 'object' &&
      item !== null &&
      !Array.isArray(item) &&
      typeof item.url === 'string' &&
      typeof item.type === 'string'
    ) {
      items.push({
        url: item.url,
        type: item.type,
        ...(typeof item.alt === 'string' ? { alt: item.alt } : {}),
      });
    }
  }
  return items;
}

function mapPostSummary(raw: RawPostSummary): PostSummary {
  return {
    id: raw.id,
    userId: raw.userId,
    content: raw.content,
    mediaUrls: mapMediaUrls(raw.mediaUrls),
    status: raw.status,
    scheduledAt: raw.scheduledAt,
    publishedAt: raw.publishedAt,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    targets: raw.postTargets.map((target) => ({
      id: target.id,
      socialAccountId: target.socialAccountId,
      platform: target.socialAccount.platform,
      platformUsername: target.socialAccount.platformUsername,
      platformName: target.socialAccount.platformName,
      platformStatus: target.platformStatus,
      externalPostId: target.externalPostId,
      externalPostUrl: target.externalPostUrl,
      errorMessage: target.errorMessage,
      publishedAt: target.publishedAt,
    })),
  };
}

function buildOrderBy(sort: PostSortOption): Prisma.PostOrderByWithRelationInput {
  const isDesc = sort.startsWith('-');
  const field = isDesc ? sort.slice(1) : sort;
  const direction: Prisma.SortOrder = isDesc ? 'desc' : 'asc';

  switch (field) {
    case 'updatedAt':
      return { updatedAt: direction };
    case 'scheduledAt':
      return { scheduledAt: direction };
    case 'publishedAt':
      return { publishedAt: direction };
    case 'createdAt':
    default:
      return { createdAt: direction };
  }
}

export class PostService {
  constructor(private readonly db: PrismaClient = prisma) {}

  private assertOwnership(targetUserId: string, actorUserId: string) {
    if (!actorUserId) {
      throw new AppError('UNAUTHENTICATED', 'Authentication is required');
    }
    if (targetUserId !== actorUserId) {
      throw new AppError(
        'UNAUTHORIZED',
        'You do not have permission to access this resource'
      );
    }
  }

  private assertContentFitsPlatforms(content: string, platforms: string[]) {
    const validation = validateContentForPlatforms(content, platforms);
    if (!validation.valid) {
      throw new AppError(
        'VALIDATION_ERROR',
        'Post content exceeds platform character limits',
        { platformViolations: validation.violations }
      );
    }
  }

  private async resolveAndValidateAccounts(
    userId: string,
    targetAccountIds: string[]
  ): Promise<Array<{ id: string; platform: string }>> {
    const uniqueIds = Array.from(new Set(targetAccountIds));
    if (uniqueIds.length === 0) {
      return [];
    }

    const accounts = await this.db.socialAccount.findMany({
      where: { id: { in: uniqueIds } },
      select: {
        id: true,
        userId: true,
        platform: true,
        isActive: true,
      },
    });

    const foundById = new Map(accounts.map((account) => [account.id, account]));
    const missingIds = uniqueIds.filter((id) => !foundById.has(id));
    if (missingIds.length > 0) {
      throw new AppError(
        'VALIDATION_ERROR',
        'One or more selected social accounts do not exist',
        { missingAccountIds: missingIds }
      );
    }

    const foreignIds = accounts
      .filter((account) => account.userId !== userId)
      .map((account) => account.id);
    if (foreignIds.length > 0) {
      throw new AppError(
        'UNAUTHORIZED',
        'You do not own one or more selected social accounts',
        { unauthorizedAccountIds: foreignIds }
      );
    }

    const inactiveIds = accounts
      .filter((account) => !account.isActive)
      .map((account) => account.id);
    if (inactiveIds.length > 0) {
      throw new AppError(
        'VALIDATION_ERROR',
        'One or more selected social accounts are inactive',
        { inactiveAccountIds: inactiveIds }
      );
    }

    return accounts.map((account) => ({
      id: account.id,
      platform: account.platform,
    }));
  }

  async createPost(
    userId: string,
    input: CreatePostInput,
    actorUserId: string = userId
  ): Promise<PostSummary> {
    this.assertOwnership(userId, actorUserId);
    const parsed = createPostSchema.parse(input);

    const validatedAccounts = await this.resolveAndValidateAccounts(
      userId,
      parsed.targetAccountIds
    );

    this.assertContentFitsPlatforms(
      parsed.content,
      validatedAccounts.map((account) => account.platform)
    );

    const scheduledAt =
      parsed.status === 'scheduled' && parsed.scheduledAt
        ? new Date(parsed.scheduledAt)
        : parsed.scheduledAt
          ? new Date(parsed.scheduledAt)
          : null;

    const created = await this.db.post.create({
      data: {
        userId,
        content: parsed.content,
        mediaUrls: parsed.mediaUrls as unknown as Prisma.InputJsonValue,
        status: parsed.status,
        scheduledAt,
        ...(validatedAccounts.length > 0
          ? {
              postTargets: {
                create: validatedAccounts.map((account) => ({
                  socialAccountId: account.id,
                  platformStatus: 'pending',
                })),
              },
            }
          : {}),
      },
      select: POST_SUMMARY_SELECT,
    });

    return mapPostSummary(created);
  }

  async getPostById(
    postId: string,
    userId: string,
    actorUserId: string = userId
  ): Promise<PostSummary> {
    this.assertOwnership(userId, actorUserId);
    const validPostId = postIdSchema.parse(postId);

    const post = await this.db.post.findUnique({
      where: { id: validPostId },
      select: POST_SUMMARY_SELECT,
    });

    if (!post) {
      throw new AppError('NOT_FOUND', 'Post not found');
    }

    if (post.userId !== userId) {
      throw new AppError(
        'UNAUTHORIZED',
        'You do not have permission to access this post'
      );
    }

    return mapPostSummary(post);
  }

  async listPosts(
    userId: string,
    query: ListPostsQuery = {},
    actorUserId: string = userId
  ): Promise<PaginatedPosts> {
    this.assertOwnership(userId, actorUserId);
    const parsed = listPostsQuerySchema.parse(query);

    const where: Prisma.PostWhereInput = {
      userId,
      ...(parsed.status ? { status: parsed.status } : {}),
      ...(parsed.platform
        ? {
            postTargets: {
              some: {
                socialAccount: {
                  platform: parsed.platform,
                },
              },
            },
          }
        : {}),
    };

    const [total, posts] = await Promise.all([
      this.db.post.count({ where }),
      this.db.post.findMany({
        where,
        orderBy: buildOrderBy(parsed.sort),
        take: parsed.limit,
        skip: parsed.offset,
        select: POST_SUMMARY_SELECT,
      }),
    ]);

    return {
      posts: posts.map(mapPostSummary),
      pagination: {
        total,
        limit: parsed.limit,
        offset: parsed.offset,
        hasMore: parsed.offset + posts.length < total,
      },
    };
  }

  async listDrafts(
    userId: string,
    options: Omit<ListPostsQuery, 'status'> = {},
    actorUserId: string = userId
  ): Promise<PaginatedPosts> {
    return this.listPosts(userId, { ...options, status: 'draft' }, actorUserId);
  }

  async updatePost(
    postId: string,
    userId: string,
    input: UpdatePostInput,
    actorUserId: string = userId
  ): Promise<PostSummary> {
    this.assertOwnership(userId, actorUserId);
    const validPostId = postIdSchema.parse(postId);
    const parsed = updatePostSchema.parse(input);

    const existing = await this.db.post.findUnique({
      where: { id: validPostId },
      select: POST_SUMMARY_SELECT,
    });

    if (!existing) {
      throw new AppError('NOT_FOUND', 'Post not found');
    }

    if (existing.userId !== userId) {
      throw new AppError(
        'UNAUTHORIZED',
        'You do not have permission to update this post'
      );
    }

    if (!EDITABLE_POST_STATUSES.includes(existing.status as PostStatus)) {
      throw new AppError(
        'CONFLICT',
        `Posts with status "${existing.status}" cannot be edited`
      );
    }

    const effectiveContent = parsed.content ?? existing.content;
    const effectiveStatus = parsed.status ?? existing.status;
    const effectiveScheduledAt =
      parsed.scheduledAt !== undefined
        ? parsed.scheduledAt
          ? new Date(parsed.scheduledAt)
          : null
        : existing.scheduledAt;

    let validatedAccounts: Array<{ id: string; platform: string }> | null = null;
    if (parsed.targetAccountIds !== undefined) {
      validatedAccounts = await this.resolveAndValidateAccounts(
        userId,
        parsed.targetAccountIds
      );
    }

    const effectivePlatforms =
      validatedAccounts !== null
        ? validatedAccounts.map((account) => account.platform)
        : existing.postTargets.map((target) => target.socialAccount.platform);

    const effectiveTargetCount =
      validatedAccounts !== null
        ? validatedAccounts.length
        : existing.postTargets.length;

    if (effectiveStatus === 'scheduled') {
      if (!effectiveScheduledAt) {
        throw new AppError(
          'VALIDATION_ERROR',
          'scheduledAt is required when status is scheduled'
        );
      }
      if (effectiveScheduledAt.getTime() <= Date.now()) {
        throw new AppError(
          'VALIDATION_ERROR',
          'scheduledAt must be in the future'
        );
      }
      if (effectiveTargetCount === 0) {
        throw new AppError(
          'VALIDATION_ERROR',
          'At least one target account is required when scheduling a post'
        );
      }
    }

    this.assertContentFitsPlatforms(effectiveContent, effectivePlatforms);

    const updateData: Prisma.PostUpdateInput = {
      ...(parsed.content !== undefined ? { content: parsed.content } : {}),
      ...(parsed.mediaUrls !== undefined
        ? { mediaUrls: parsed.mediaUrls as unknown as Prisma.InputJsonValue }
        : {}),
      ...(parsed.status !== undefined ? { status: parsed.status } : {}),
      ...(parsed.scheduledAt !== undefined
        ? { scheduledAt: effectiveScheduledAt }
        : {}),
    };

    const updated = await this.db.$transaction(async (tx) => {
      if (validatedAccounts !== null) {
        await tx.postTarget.deleteMany({ where: { postId: validPostId } });
        if (validatedAccounts.length > 0) {
          await tx.postTarget.createMany({
            data: validatedAccounts.map((account) => ({
              postId: validPostId,
              socialAccountId: account.id,
              platformStatus: 'pending',
            })),
          });
        }
      }

      return tx.post.update({
        where: { id: validPostId },
        data: updateData,
        select: POST_SUMMARY_SELECT,
      });
    });

    return mapPostSummary(updated);
  }

  async deletePost(
    postId: string,
    userId: string,
    actorUserId: string = userId
  ): Promise<void> {
    this.assertOwnership(userId, actorUserId);
    const validPostId = postIdSchema.parse(postId);

    const existing = await this.db.post.findUnique({
      where: { id: validPostId },
      select: { id: true, userId: true },
    });

    if (!existing) {
      throw new AppError('NOT_FOUND', 'Post not found');
    }

    if (existing.userId !== userId) {
      throw new AppError(
        'UNAUTHORIZED',
        'You do not have permission to delete this post'
      );
    }

    await this.db.post.delete({ where: { id: validPostId } });
  }

  async getUserSelectableAccounts(
    userId: string,
    actorUserId: string = userId
  ): Promise<SelectableSocialAccount[]> {
    this.assertOwnership(userId, actorUserId);

    return this.db.socialAccount.findMany({
      where: { userId, isActive: true },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        platform: true,
        platformUsername: true,
        platformName: true,
        isActive: true,
      },
    });
  }
}

export const postService = new PostService();
