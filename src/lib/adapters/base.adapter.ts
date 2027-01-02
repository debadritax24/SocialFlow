import type { SupportedPlatform } from '@/lib/config/platforms';

export class PublishingError extends Error {
  public readonly retryable: boolean;
  public readonly httpStatusCode?: number;
  public readonly errorCode?: string;

  constructor(
    message: string,
    options: {
      retryable: boolean;
      httpStatusCode?: number;
      errorCode?: string;
    }
  ) {
    super(message);
    this.name = 'PublishingError';
    this.retryable = options.retryable;
    this.httpStatusCode = options.httpStatusCode;
    this.errorCode = options.errorCode;
  }
}

export interface PublishParams {
  content: string;
  accessToken: string;
  platformUserId: string;
  platformUsername?: string | null;
}

export interface PublishResult {
  externalPostId: string;
  externalPostUrl: string | null;
}

export interface AdapterValidationResult {
  valid: boolean;
  message?: string;
}

export interface SocialMediaAdapter {
  readonly platform: SupportedPlatform;
  getCharacterLimit(): number;
  validateContent(content: string): AdapterValidationResult;
  publish(params: PublishParams): Promise<PublishResult>;
}

export function isRetryableHttpStatus(status: number): boolean {
  return status === 429 || status >= 500;
}
