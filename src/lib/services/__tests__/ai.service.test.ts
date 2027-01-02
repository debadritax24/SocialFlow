import { describe, expect, it, vi } from 'vitest';
import { AppError } from '@/lib/api/response';
import type { AiProvider } from '@/types/ai.types';
import type { AiUsageTracker } from '../ai-usage.service';
import { AIService } from '../ai.service';

function createMocks() {
  const provider: AiProvider = {
    providerName: 'gemini',
    generateJson: vi.fn(),
  };
  const usageTracker: AiUsageTracker = {
    record: vi.fn(async () => undefined),
  };
  return { provider, usageTracker };
}

describe('AIService', () => {
  it('generates validated variations and tracks usage without storing prompts', async () => {
    const { provider, usageTracker } = createMocks();
    vi.mocked(provider.generateJson).mockResolvedValueOnce({
      text: JSON.stringify({
        variations: [
          'First launch post for X.',
          'Second launch post for X.',
        ],
      }),
      model: 'gemini-2.0-flash',
      provider: 'gemini',
      usage: { promptTokens: 50, completionTokens: 30, totalTokens: 80 },
    });

    const service = new AIService(provider, usageTracker);
    const result = await service.generateContent(
      'user_123',
      {
        topic: 'Launching SocialFlow',
        platform: 'twitter',
        tone: 'professional',
        objective: 'awareness',
        variations: 2,
      },
      'user_123'
    );

    expect(result.variations).toHaveLength(2);
    expect(result.maxCharacterLimit).toBe(280);
    expect(usageTracker.record).toHaveBeenCalledWith({
      userId: 'user_123',
      operation: 'generate',
      provider: 'gemini',
      model: 'gemini-2.0-flash',
      status: 'success',
      errorCode: undefined,
      usage: { promptTokens: 50, completionTokens: 30, totalTokens: 80 },
    });
    const recordedEntry = vi.mocked(usageTracker.record).mock.calls[0]?.[0];
    expect(recordedEntry).not.toHaveProperty('prompt');
  });

  it('rejects unauthenticated and cross-user requests before calling provider', async () => {
    const { provider, usageTracker } = createMocks();
    const service = new AIService(provider, usageTracker);

    await expect(
      service.generateContent(
        'user_123',
        {
          topic: 'Valid topic',
          platform: 'twitter',
          tone: 'professional',
          objective: 'engagement',
        },
        ''
      )
    ).rejects.toMatchObject({ code: 'UNAUTHENTICATED', statusCode: 401 });

    await expect(
      service.refineContent(
        'user_123',
        {
          content: 'Draft text',
          action: 'rewrite',
          platform: 'linkedin',
        },
        'user_other'
      )
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED', statusCode: 403 });

    expect(provider.generateJson).not.toHaveBeenCalled();
  });

  it('rejects generated variations that exceed platform character limits and logs failure', async () => {
    const { provider, usageTracker } = createMocks();
    vi.mocked(provider.generateJson).mockResolvedValueOnce({
      text: JSON.stringify({
        variations: ['a'.repeat(320)],
      }),
      model: 'gemini-2.0-flash',
      provider: 'gemini',
    });

    const service = new AIService(provider, usageTracker);
    await expect(
      service.generateContent(
        'user_123',
        {
          topic: 'Long output test',
          platform: 'twitter',
          tone: 'casual',
          objective: 'engagement',
          variations: 1,
        },
        'user_123'
      )
    ).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE', statusCode: 503 });

    expect(usageTracker.record).toHaveBeenCalledWith(
      expect.objectContaining({
        operation: 'generate',
        status: 'failed',
        errorCode: 'SERVICE_UNAVAILABLE',
      })
    );
  });

  it('handles malformed JSON and provider timeout/errors safely', async () => {
    const { provider, usageTracker } = createMocks();
    vi.mocked(provider.generateJson).mockResolvedValueOnce({
      text: 'not valid json {',
      model: 'gemini-2.0-flash',
      provider: 'gemini',
    });

    const service = new AIService(provider, usageTracker);
    await expect(
      service.refineContent(
        'user_123',
        {
          content: 'Draft to refine',
          action: 'improve_hook',
          platform: 'linkedin',
        },
        'user_123'
      )
    ).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE', statusCode: 503 });

    vi.mocked(provider.generateJson).mockRejectedValueOnce(
      new AppError('SERVICE_UNAVAILABLE', 'AI generation timed out.')
    );
    await expect(
      service.adaptContent(
        'user_123',
        {
          content: 'Launch update',
          platforms: ['twitter'],
        },
        'user_123'
      )
    ).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE', statusCode: 503 });
  });

  it('refines content while preserving originalContent in response', async () => {
    const { provider, usageTracker } = createMocks();
    vi.mocked(provider.generateJson).mockResolvedValueOnce({
      text: JSON.stringify({
        results: ['Sharper version of the draft.'],
      }),
      model: 'gemini-2.0-flash',
      provider: 'gemini',
    });

    const service = new AIService(provider, usageTracker);
    const result = await service.refineContent(
      'user_123',
      {
        content: 'Original draft text.',
        action: 'rewrite',
        platform: 'twitter',
      },
      'user_123'
    );

    expect(result.originalContent).toBe('Original draft text.');
    expect(result.results).toEqual(['Sharper version of the draft.']);
  });

  it('adapts content for multiple platforms and checks each output limit', async () => {
    const { provider, usageTracker } = createMocks();
    vi.mocked(provider.generateJson).mockResolvedValueOnce({
      text: JSON.stringify({
        adaptations: [
          { platform: 'twitter', content: 'Concise X take.' },
          {
            platform: 'linkedin',
            content: 'Structured LinkedIn post with clear takeaways.',
          },
        ],
      }),
      model: 'gemini-2.0-flash',
      provider: 'gemini',
    });

    const service = new AIService(provider, usageTracker);
    const result = await service.adaptContent(
      'user_123',
      {
        content: 'We shipped a new scheduling workflow.',
        platforms: ['twitter', 'linkedin'],
      },
      'user_123'
    );

    expect(result.adaptations).toHaveLength(2);
    expect(result.adaptations[0]).toMatchObject({
      platform: 'twitter',
      maxCharacterLimit: 280,
    });
    expect(result.adaptations[1]).toMatchObject({
      platform: 'linkedin',
      maxCharacterLimit: 3000,
    });
  });
});
