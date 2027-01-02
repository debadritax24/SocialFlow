import type { SupportedPlatform } from '@/lib/config/platforms';

export const AI_TONES = [
  'professional',
  'casual',
  'engaging',
  'informative',
  'bold',
  'empathetic',
] as const;
export type AiTone = (typeof AI_TONES)[number];

export const AI_OBJECTIVES = [
  'awareness',
  'engagement',
  'education',
  'promotion',
  'thought_leadership',
] as const;
export type AiObjective = (typeof AI_OBJECTIVES)[number];

export const AI_REFINEMENT_ACTIONS = [
  'rewrite',
  'shorten',
  'expand',
  'change_tone',
  'improve_hook',
  'alternative_headlines',
  'improve_cta',
  'grammar_readability',
] as const;
export type AiRefinementAction = (typeof AI_REFINEMENT_ACTIONS)[number];

export type AiOperation = 'generate' | 'refine' | 'adapt';

export interface AiTokenUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface AiProviderResponse {
  text: string;
  model: string;
  provider: string;
  usage?: AiTokenUsage;
}

export interface AiProvider {
  readonly providerName: string;
  generateJson(prompt: string): Promise<AiProviderResponse>;
}

export interface GenerateContentInput {
  topic: string;
  platform: SupportedPlatform;
  tone: AiTone;
  audience?: string;
  objective: AiObjective;
  keywords?: string[];
  context?: string;
  variations?: number;
}

export interface GenerateContentResult {
  platform: SupportedPlatform;
  maxCharacterLimit: number;
  variations: string[];
  provider: string;
  model: string;
}

export interface RefineContentInput {
  content: string;
  action: AiRefinementAction;
  platform: SupportedPlatform;
  tone?: AiTone;
  targetLength?: number;
}

export interface RefineContentResult {
  action: AiRefinementAction;
  platform: SupportedPlatform;
  maxCharacterLimit: number;
  originalContent: string;
  results: string[];
  provider: string;
  model: string;
}

export interface AdaptContentInput {
  content: string;
  platforms: SupportedPlatform[];
  tone?: AiTone;
  audience?: string;
  objective?: AiObjective;
}

export interface AdaptedPlatformPost {
  platform: SupportedPlatform;
  maxCharacterLimit: number;
  content: string;
}

export interface AdaptContentResult {
  originalContent: string;
  adaptations: AdaptedPlatformPost[];
  provider: string;
  model: string;
}

export interface AiUsageLogInput {
  userId: string;
  operation: AiOperation;
  provider: string;
  model?: string;
  status: 'success' | 'failed';
  errorCode?: string;
  usage?: AiTokenUsage;
}
