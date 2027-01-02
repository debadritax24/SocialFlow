import { GoogleGenerativeAI } from '@google/generative-ai';
import { AppError } from '@/lib/api/response';
import type { AiProvider, AiProviderResponse } from '@/types/ai.types';

const DEFAULT_GEMINI_MODEL = 'gemini-2.0-flash';
const DEFAULT_TIMEOUT_MS = 25_000;
const MAX_OUTPUT_TOKENS = 2048;

export function parseTimeoutMs(raw: string | undefined): number {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 1000 || parsed > 120_000) {
    return DEFAULT_TIMEOUT_MS;
  }
  return Math.floor(parsed);
}

export function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? (fenced[1] ?? '').trim() : trimmed;
}

export interface GeminiProviderOptions {
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
}

export class GeminiProvider implements AiProvider {
  public readonly providerName = 'gemini';
  private readonly apiKey: string | undefined;
  private readonly modelName: string;
  private readonly timeoutMs: number;

  constructor(options: GeminiProviderOptions = {}) {
    this.apiKey = options.apiKey ?? process.env.GEMINI_API_KEY;
    this.modelName =
      options.model ?? (process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL);
    this.timeoutMs =
      options.timeoutMs ?? parseTimeoutMs(process.env.GEMINI_TIMEOUT_MS);
  }

  async generateJson(prompt: string): Promise<AiProviderResponse> {
    if (!this.apiKey || !this.apiKey.trim()) {
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        'AI assistant is not configured. Missing server Gemini API credentials.'
      );
    }

    const client = new GoogleGenerativeAI(this.apiKey);
    const model = client.getGenerativeModel({
      model: this.modelName,
      generationConfig: {
        responseMimeType: 'application/json',
        maxOutputTokens: MAX_OUTPUT_TOKENS,
        temperature: 0.7,
      },
    });

    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([
        model.generateContent(prompt),
        new Promise<never>((_, reject) => {
          timeoutHandle = setTimeout(() => {
            reject(
              new AppError(
                'SERVICE_UNAVAILABLE',
                'AI generation timed out. Please try again.'
              )
            );
          }, this.timeoutMs);
        }),
      ]);

      const response = result.response;
      const text = response.text();
      if (!text || !text.trim()) {
        throw new AppError(
          'SERVICE_UNAVAILABLE',
          'AI provider returned an empty response.'
        );
      }

      const usageMetadata = response.usageMetadata;
      return {
        text: extractJsonString(text),
        model: this.modelName,
        provider: this.providerName,
        usage: usageMetadata
          ? {
              promptTokens: usageMetadata.promptTokenCount,
              completionTokens: usageMetadata.candidatesTokenCount,
              totalTokens: usageMetadata.totalTokenCount,
            }
          : undefined,
      };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      console.error('Gemini provider error:', error);
      throw new AppError(
        'SERVICE_UNAVAILABLE',
        'Unable to generate AI content right now. Please try again later.'
      );
    } finally {
      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
      }
    }
  }
}

export const geminiProvider = new GeminiProvider();
