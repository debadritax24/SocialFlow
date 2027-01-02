import { AppError } from '@/lib/api/response';
import { geminiProvider } from '@/lib/ai/gemini-client';
import {
  PLATFORM_CONFIG,
  validateContentForPlatforms,
  type SupportedPlatform,
} from '@/lib/config/platforms';
import {
  aiUsageService,
  type AiUsageTracker,
} from '@/lib/services/ai-usage.service';
import {
  adaptContentSchema,
  generateContentSchema,
  providerAdaptOutputSchema,
  providerGenerateOutputSchema,
  providerRefineOutputSchema,
  refineContentSchema,
} from '@/lib/validators/ai.validator';
import type {
  AdaptContentInput,
  AdaptContentResult,
  AiOperation,
  AiProvider,
  AiRefinementAction,
  AiTokenUsage,
  GenerateContentInput,
  GenerateContentResult,
  RefineContentInput,
  RefineContentResult,
} from '@/types/ai.types';

const REFINEMENT_INSTRUCTIONS: Record<AiRefinementAction, string> = {
  rewrite:
    'Rewrite the post to be clearer, sharper, and more natural while preserving the core message.',
  shorten:
    'Shorten the post significantly while keeping the key point and value intact.',
  expand:
    'Expand the post with helpful, relevant detail and structure without adding fluff or invented facts.',
  change_tone: 'Rewrite the post using the requested tone.',
  improve_hook:
    'Improve the opening hook line so the post immediately captures attention while staying accurate.',
  alternative_headlines:
    'Provide alternative opening headlines/hooks for the post (one option per array item).',
  improve_cta:
    'Strengthen the call to action at the end so readers know what to reflect on, reply to, or do next.',
  grammar_readability:
    'Fix grammar, spelling, punctuation, and sentence flow for maximum readability.',
};

function parseJsonPayload(rawText: string): unknown {
  try {
    return JSON.parse(rawText);
  } catch {
    throw new AppError(
      'SERVICE_UNAVAILABLE',
      'AI provider returned malformed output. Please try again.'
    );
  }
}

export class AIService {
  constructor(
    private readonly provider: AiProvider = geminiProvider,
    private readonly usageTracker: AiUsageTracker = aiUsageService
  ) {}

  private assertOwnership(targetUserId: string, actorUserId: string) {
    if (!actorUserId) {
      throw new AppError('UNAUTHENTICATED', 'Authentication is required');
    }
    if (targetUserId !== actorUserId) {
      throw new AppError(
        'UNAUTHORIZED',
        'You do not have permission to perform this AI operation'
      );
    }
  }

  private assertOutputFitsPlatform(content: string, platform: SupportedPlatform) {
    const check = validateContentForPlatforms(content, [platform]);
    if (!check.valid) {
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        `AI output exceeded the ${PLATFORM_CONFIG[platform].maxContentLength}-character limit for ${PLATFORM_CONFIG[platform].label}. Please regenerate.`
      );
    }
  }

  private async logOutcome(
    userId: string,
    operation: AiOperation,
    status: 'success' | 'failed',
    details?: { model?: string; usage?: AiTokenUsage; errorCode?: string }
  ) {
    await this.usageTracker.record({
      userId,
      operation,
      provider: this.provider.providerName,
      model: details?.model,
      status,
      errorCode: details?.errorCode,
      usage: details?.usage,
    });
  }

  async generateContent(
    userId: string,
    input: GenerateContentInput,
    actorUserId: string = userId
  ): Promise<GenerateContentResult> {
    this.assertOwnership(userId, actorUserId);
    const parsed = generateContentSchema.parse(input);
    const rule = PLATFORM_CONFIG[parsed.platform];

    const prompt = [
      'You are SocialFlow AI, a social media copywriting assistant.',
      `Write exactly ${parsed.variations} distinct post variations for ${rule.label}.`,
      `Hard character limit: ${rule.maxContentLength} characters per variation (including spaces and emojis).`,
      `Tone: ${parsed.tone}.`,
      `Objective: ${parsed.objective.replace('_', ' ')}.`,
      parsed.audience ? `Target audience: ${parsed.audience}.` : null,
      parsed.keywords.length > 0
        ? `Include keywords naturally where appropriate: ${parsed.keywords.join(', ')}.`
        : null,
      parsed.context ? `Additional context: ${parsed.context}.` : null,
      `Topic / idea: ${parsed.topic}`,
      'Do not fabricate statistics, links, or guarantee engagement.',
      'Respond strictly with valid JSON matching: { "variations": ["post 1", "post 2"] }',
    ]
      .filter(Boolean)
      .join('\n');

    let responseModel: string | undefined;
    let responseUsage: AiTokenUsage | undefined;
    try {
      const response = await this.provider.generateJson(prompt);
      responseModel = response.model;
      responseUsage = response.usage;

      const json = parseJsonPayload(response.text);
      const output = providerGenerateOutputSchema.safeParse(json);
      if (!output.success) {
        throw new AppError(
          'SERVICE_UNAVAILABLE',
          'AI provider returned an unexpected response format. Please try again.'
        );
      }

      const variations = output.data.variations.slice(0, parsed.variations);
      for (const variation of variations) {
        this.assertOutputFitsPlatform(variation, parsed.platform);
      }

      await this.logOutcome(userId, 'generate', 'success', {
        model: response.model,
        usage: response.usage,
      });

      return {
        platform: parsed.platform,
        maxCharacterLimit: rule.maxContentLength,
        variations,
        provider: response.provider,
        model: response.model,
      };
    } catch (error) {
      const errorCode = error instanceof AppError ? error.code : 'INTERNAL_ERROR';
      await this.logOutcome(userId, 'generate', 'failed', {
        model: responseModel,
        usage: responseUsage,
        errorCode,
      });
      throw error;
    }
  }

  async refineContent(
    userId: string,
    input: RefineContentInput,
    actorUserId: string = userId
  ): Promise<RefineContentResult> {
    this.assertOwnership(userId, actorUserId);
    const parsed = refineContentSchema.parse(input);
    const rule = PLATFORM_CONFIG[parsed.platform];
    const maxAllowed = parsed.targetLength ?? rule.maxContentLength;

    const prompt = [
      'You are SocialFlow AI, a social media editing assistant.',
      `Task: ${REFINEMENT_INSTRUCTIONS[parsed.action]}`,
      `Target platform: ${rule.label}.`,
      `Hard character limit: ${maxAllowed} characters per item.`,
      parsed.tone ? `Desired tone: ${parsed.tone}.` : null,
      'Return 1 to 3 strong options. Do not invent facts or claim guaranteed results.',
      `Original content:\n"""\n${parsed.content}\n"""`,
      'Respond strictly with valid JSON matching: { "results": ["option 1", "option 2"] }',
    ]
      .filter(Boolean)
      .join('\n');

    let responseModel: string | undefined;
    let responseUsage: AiTokenUsage | undefined;
    try {
      const response = await this.provider.generateJson(prompt);
      responseModel = response.model;
      responseUsage = response.usage;

      const json = parseJsonPayload(response.text);
      const output = providerRefineOutputSchema.safeParse(json);
      if (!output.success) {
        throw new AppError(
          'SERVICE_UNAVAILABLE',
          'AI provider returned an unexpected response format. Please try again.'
        );
      }

      for (const item of output.data.results) {
        this.assertOutputFitsPlatform(item, parsed.platform);
      }

      await this.logOutcome(userId, 'refine', 'success', {
        model: response.model,
        usage: response.usage,
      });

      return {
        action: parsed.action,
        platform: parsed.platform,
        maxCharacterLimit: rule.maxContentLength,
        originalContent: parsed.content,
        results: output.data.results,
        provider: response.provider,
        model: response.model,
      };
    } catch (error) {
      const errorCode = error instanceof AppError ? error.code : 'INTERNAL_ERROR';
      await this.logOutcome(userId, 'refine', 'failed', {
        model: responseModel,
        usage: responseUsage,
        errorCode,
      });
      throw error;
    }
  }

  async adaptContent(
    userId: string,
    input: AdaptContentInput,
    actorUserId: string = userId
  ): Promise<AdaptContentResult> {
    this.assertOwnership(userId, actorUserId);
    const parsed = adaptContentSchema.parse(input);

    const platformRules = parsed.platforms
      .map(
        (platform) =>
          `- ${platform} (${PLATFORM_CONFIG[platform].label}): max ${PLATFORM_CONFIG[platform].maxContentLength} characters`
      )
      .join('\n');

    const prompt = [
      'You are SocialFlow AI, a social media adaptation assistant.',
      'Adapt the following idea/post for each requested platform, tailoring length, structure, and formatting.',
      'Platforms and hard character limits:',
      platformRules,
      parsed.tone ? `Tone: ${parsed.tone}.` : null,
      parsed.audience ? `Target audience: ${parsed.audience}.` : null,
      parsed.objective
        ? `Objective: ${parsed.objective.replace('_', ' ')}.`
        : null,
      'Do not invent unsupported platform features, facts, or promise guaranteed engagement.',
      `Original content:\n"""\n${parsed.content}\n"""`,
      'Respond strictly with valid JSON matching: { "adaptations": [{ "platform": "twitter", "content": "..." }] }',
    ]
      .filter(Boolean)
      .join('\n');

    let responseModel: string | undefined;
    let responseUsage: AiTokenUsage | undefined;
    try {
      const response = await this.provider.generateJson(prompt);
      responseModel = response.model;
      responseUsage = response.usage;

      const json = parseJsonPayload(response.text);
      const output = providerAdaptOutputSchema.safeParse(json);
      if (!output.success) {
        throw new AppError(
          'SERVICE_UNAVAILABLE',
          'AI provider returned an unexpected response format. Please try again.'
        );
      }

      const byPlatform = new Map(
        output.data.adaptations.map((entry) => [entry.platform, entry.content])
      );

      const adaptations = parsed.platforms.map((platform) => {
        const adaptedText = byPlatform.get(platform);
        if (!adaptedText) {
          throw new AppError(
            'SERVICE_UNAVAILABLE',
            `AI provider did not return an adaptation for ${PLATFORM_CONFIG[platform].label}.`
          );
        }
        this.assertOutputFitsPlatform(adaptedText, platform);
        return {
          platform,
          maxCharacterLimit: PLATFORM_CONFIG[platform].maxContentLength,
          content: adaptedText,
        };
      });

      await this.logOutcome(userId, 'adapt', 'success', {
        model: response.model,
        usage: response.usage,
      });

      return {
        originalContent: parsed.content,
        adaptations,
        provider: response.provider,
        model: response.model,
      };
    } catch (error) {
      const errorCode = error instanceof AppError ? error.code : 'INTERNAL_ERROR';
      await this.logOutcome(userId, 'adapt', 'failed', {
        model: responseModel,
        usage: responseUsage,
        errorCode,
      });
      throw error;
    }
  }
}

export const aiService = new AIService();
