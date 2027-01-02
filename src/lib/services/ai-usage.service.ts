import type { PrismaClient } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import type { AiUsageLogInput } from '@/types/ai.types';

export interface AiUsageTracker {
  record(entry: AiUsageLogInput): Promise<void>;
}

export class AiUsageService implements AiUsageTracker {
  constructor(private readonly db: PrismaClient = prisma) {}

  async record(entry: AiUsageLogInput): Promise<void> {
    try {
      await this.db.aiUsageLog.create({
        data: {
          userId: entry.userId,
          operation: entry.operation,
          provider: entry.provider,
          model: entry.model ?? null,
          status: entry.status,
          errorCode: entry.errorCode ?? null,
          promptTokens: entry.usage?.promptTokens ?? null,
          completionTokens: entry.usage?.completionTokens ?? null,
          totalTokens: entry.usage?.totalTokens ?? null,
        },
      });
    } catch (error) {
      // Usage tracking is best-effort and must not break AI responses.
      console.error('Failed to record AI usage log:', error);
    }
  }
}

export const aiUsageService = new AiUsageService();
