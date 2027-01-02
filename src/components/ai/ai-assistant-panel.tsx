'use client';

import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  RefreshCw,
  Sparkles,
  ArrowDownLeft,
} from 'lucide-react';
import {
  PLATFORM_CONFIG,
  SUPPORTED_PLATFORMS,
  type SupportedPlatform,
} from '@/lib/config/platforms';
import {
  AI_OBJECTIVES,
  AI_REFINEMENT_ACTIONS,
  AI_TONES,
  type AdaptContentResult,
  type AiObjective,
  type AiRefinementAction,
  type AiTone,
  type GenerateContentResult,
  type RefineContentResult,
} from '@/types/ai.types';

const ACTION_LABELS: Record<AiRefinementAction, string> = {
  rewrite: 'Rewrite',
  shorten: 'Shorten',
  expand: 'Expand',
  change_tone: 'Change tone',
  improve_hook: 'Improve hook',
  alternative_headlines: 'Alternative headlines',
  improve_cta: 'Improve CTA',
  grammar_readability: 'Grammar & readability',
};

const OBJECTIVE_LABELS: Record<AiObjective, string> = {
  awareness: 'Awareness',
  engagement: 'Engagement',
  education: 'Education',
  promotion: 'Promotion',
  thought_leadership: 'Thought leadership',
};

type AssistantTab = 'generate' | 'refine' | 'adapt';

interface AiAssistantPanelProps {
  editorContent: string;
  onUseContent: (text: string) => void;
}

export function AiAssistantPanel({
  editorContent,
  onUseContent,
}: AiAssistantPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<AssistantTab>('generate');

  // Generate form state
  const [topic, setTopic] = useState('');
  const [genPlatform, setGenPlatform] = useState<SupportedPlatform>('twitter');
  const [genTone, setGenTone] = useState<AiTone>('professional');
  const [genAudience, setGenAudience] = useState('');
  const [genObjective, setGenObjective] = useState<AiObjective>('engagement');
  const [genKeywords, setGenKeywords] = useState('');
  const [genContext, setGenContext] = useState('');
  const [genVariations, setGenVariations] = useState(3);

  // Refine form state
  const [refineAction, setRefineAction] =
    useState<AiRefinementAction>('rewrite');
  const [refinePlatform, setRefinePlatform] =
    useState<SupportedPlatform>('twitter');
  const [refineTone, setRefineTone] = useState<AiTone>('engaging');

  // Adapt form state
  const [adaptPlatforms, setAdaptPlatforms] = useState<SupportedPlatform[]>([
    'twitter',
    'linkedin',
  ]);
  const [adaptTone, setAdaptTone] = useState<AiTone>('professional');

  // Shared UI state
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [pendingReplaceText, setPendingReplaceText] = useState<string | null>(
    null
  );

  // Results
  const [generateResult, setGenerateResult] =
    useState<GenerateContentResult | null>(null);
  const [refineResult, setRefineResult] = useState<RefineContentResult | null>(
    null
  );
  const [adaptResult, setAdaptResult] = useState<AdaptContentResult | null>(
    null
  );

  function requestUseContent(text: string) {
    if (editorContent.trim().length > 0) {
      setPendingReplaceText(text);
      return;
    }
    onUseContent(text);
  }

  function confirmReplaceContent() {
    if (pendingReplaceText) {
      onUseContent(pendingReplaceText);
      setPendingReplaceText(null);
    }
  }

  async function handleCopy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      setErrorMessage('Could not copy to clipboard in this browser.');
    }
  }

  function toggleAdaptPlatform(platform: SupportedPlatform) {
    setAdaptPlatforms((prev) =>
      prev.includes(platform)
        ? prev.filter((item) => item !== platform)
        : [...prev, platform]
    );
  }

  async function handleGenerate() {
    setErrorMessage(null);
    const trimmedTopic = topic.trim();
    if (trimmedTopic.length < 3) {
      setErrorMessage('Enter a topic or idea of at least 3 characters.');
      return;
    }

    const keywords = genKeywords
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 10);

    setIsLoading(true);
    try {
      const response = await fetch('/api/v1/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: trimmedTopic,
          platform: genPlatform,
          tone: genTone,
          audience: genAudience.trim() || undefined,
          objective: genObjective,
          keywords,
          context: genContext.trim() || undefined,
          variations: genVariations,
        }),
      });
      const result = (await response.json()) as {
        success: boolean;
        data?: GenerateContentResult;
        error?: { message?: string };
      };
      if (!response.ok || !result.success || !result.data) {
        setErrorMessage(
          result.error?.message ?? 'Failed to generate AI content.'
        );
        return;
      }
      setGenerateResult(result.data);
    } catch {
      setErrorMessage('Network error while generating content.');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleRefine() {
    setErrorMessage(null);
    const source = editorContent.trim();
    if (!source) {
      setErrorMessage(
        'Write or insert text into the Post Content editor first to refine it.'
      );
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/v1/ai/refine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: source,
          action: refineAction,
          platform: refinePlatform,
          ...(refineAction === 'change_tone' ? { tone: refineTone } : {}),
        }),
      });
      const result = (await response.json()) as {
        success: boolean;
        data?: RefineContentResult;
        error?: { message?: string };
      };
      if (!response.ok || !result.success || !result.data) {
        setErrorMessage(result.error?.message ?? 'Failed to refine content.');
        return;
      }
      setRefineResult(result.data);
    } catch {
      setErrorMessage('Network error while refining content.');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleAdapt() {
    setErrorMessage(null);
    const source = editorContent.trim() || topic.trim();
    if (!source) {
      setErrorMessage(
        'Add text to the Post Content editor (or a topic in Generate) to adapt.'
      );
      return;
    }
    if (adaptPlatforms.length === 0) {
      setErrorMessage('Select at least one platform to adapt for.');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/v1/ai/adapt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: source,
          platforms: adaptPlatforms,
          tone: adaptTone,
        }),
      });
      const result = (await response.json()) as {
        success: boolean;
        data?: AdaptContentResult;
        error?: { message?: string };
      };
      if (!response.ok || !result.success || !result.data) {
        setErrorMessage(result.error?.message ?? 'Failed to adapt content.');
        return;
      }
      setAdaptResult(result.data);
    } catch {
      setErrorMessage('Network error while adapting content.');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-6 py-4 text-left"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-slate-900 dark:text-slate-100" />
          <span className="text-sm font-semibold">AI Content Assistant</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            Drafts only
          </span>
        </div>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {isOpen ? 'Hide' : 'Open'}
        </span>
      </button>

      {isOpen ? (
        <div className="space-y-4 border-t border-slate-200 p-6 dark:border-slate-800">
          <div className="flex flex-wrap gap-2">
            {(['generate', 'refine', 'adapt'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setActiveTab(tab);
                  setErrorMessage(null);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  activeTab === tab
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {errorMessage ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          {pendingReplaceText ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              <p className="font-medium">
                Replace your existing editor content?
              </p>
              <p className="mt-1 opacity-80">
                Your current draft will be replaced with the selected AI text.
                You can review and edit before saving.
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={confirmReplaceContent}
                  className="rounded-md bg-slate-900 px-3 py-1.5 font-medium text-white dark:bg-slate-100 dark:text-slate-900"
                >
                  Replace draft
                </button>
                <button
                  type="button"
                  onClick={() => setPendingReplaceText(null)}
                  className="rounded-md border border-slate-300 px-3 py-1.5 font-medium dark:border-slate-700"
                >
                  Keep existing
                </button>
              </div>
            </div>
          ) : null}

          {activeTab === 'generate' ? (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="ai-topic"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Topic or brief
                </label>
                <textarea
                  id="ai-topic"
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  rows={3}
                  placeholder="Describe what you want to post about..."
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="ai-gen-platform"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Platform
                  </label>
                  <select
                    id="ai-gen-platform"
                    value={genPlatform}
                    onChange={(event) =>
                      setGenPlatform(event.target.value as SupportedPlatform)
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    {SUPPORTED_PLATFORMS.map((platform) => (
                      <option key={platform} value={platform}>
                        {PLATFORM_CONFIG[platform].label} (
                        {PLATFORM_CONFIG[platform].maxContentLength})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ai-gen-tone"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Tone
                  </label>
                  <select
                    id="ai-gen-tone"
                    value={genTone}
                    onChange={(event) =>
                      setGenTone(event.target.value as AiTone)
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm capitalize dark:border-slate-700 dark:bg-slate-900"
                  >
                    {AI_TONES.map((tone) => (
                      <option key={tone} value={tone}>
                        {tone}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ai-gen-objective"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Objective
                  </label>
                  <select
                    id="ai-gen-objective"
                    value={genObjective}
                    onChange={(event) =>
                      setGenObjective(event.target.value as AiObjective)
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    {AI_OBJECTIVES.map((objective) => (
                      <option key={objective} value={objective}>
                        {OBJECTIVE_LABELS[objective]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="ai-gen-audience"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Audience (optional)
                  </label>
                  <input
                    id="ai-gen-audience"
                    type="text"
                    value={genAudience}
                    onChange={(event) => setGenAudience(event.target.value)}
                    placeholder="e.g., Indie founders, product engineers"
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ai-gen-keywords"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Keywords (comma-separated, optional)
                  </label>
                  <input
                    id="ai-gen-keywords"
                    type="text"
                    value={genKeywords}
                    onChange={(event) => setGenKeywords(event.target.value)}
                    placeholder="e.g., launch, SaaS, automation"
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="ai-gen-context"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Extra context (optional)
                  </label>
                  <input
                    id="ai-gen-context"
                    type="text"
                    value={genContext}
                    onChange={(event) => setGenContext(event.target.value)}
                    placeholder="Any constraints or details to keep in mind"
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="ai-gen-variations"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Variations
                  </label>
                  <select
                    id="ai-gen-variations"
                    value={genVariations}
                    onChange={(event) =>
                      setGenVariations(Number(event.target.value))
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    {[1, 2, 3, 4].map((count) => (
                      <option key={count} value={count}>
                        {count}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={isLoading}
                  className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {isLoading
                    ? 'Generating...'
                    : generateResult
                      ? 'Regenerate'
                      : 'Generate'}
                </button>
                {generateResult ? (
                  <button
                    type="button"
                    onClick={handleGenerate}
                    disabled={isLoading}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-2 text-xs font-medium hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Try again
                  </button>
                ) : null}
              </div>

              {generateResult ? (
                <div className="space-y-2.5 pt-2">
                  {generateResult.variations.map((text, index) => {
                    const key = `gen-${index}`;
                    return (
                      <div
                        key={key}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <p className="whitespace-pre-wrap text-sm text-slate-800 dark:text-slate-200">
                          {text}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-slate-500 dark:text-slate-400">
                            {text.length} / {generateResult.maxCharacterLimit}{' '}
                            chars
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopy(key, text)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 font-medium hover:bg-white dark:border-slate-700 dark:hover:bg-slate-800"
                            >
                              {copiedKey === key ? (
                                <Check className="h-3 w-3" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              {copiedKey === key ? 'Copied' : 'Copy'}
                            </button>
                            <button
                              type="button"
                              onClick={() => requestUseContent(text)}
                              className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                            >
                              <ArrowDownLeft className="h-3 w-3" />
                              Use in Editor
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : null}

          {activeTab === 'refine' ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Refines the current text in your Post Content editor without
                overwriting it automatically.
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="ai-refine-action"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Refinement action
                  </label>
                  <select
                    id="ai-refine-action"
                    value={refineAction}
                    onChange={(event) =>
                      setRefineAction(event.target.value as AiRefinementAction)
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    {AI_REFINEMENT_ACTIONS.map((action) => (
                      <option key={action} value={action}>
                        {ACTION_LABELS[action]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ai-refine-platform"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Target platform
                  </label>
                  <select
                    id="ai-refine-platform"
                    value={refinePlatform}
                    onChange={(event) =>
                      setRefinePlatform(event.target.value as SupportedPlatform)
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    {SUPPORTED_PLATFORMS.map((platform) => (
                      <option key={platform} value={platform}>
                        {PLATFORM_CONFIG[platform].label}
                      </option>
                    ))}
                  </select>
                </div>

                {refineAction === 'change_tone' ? (
                  <div>
                    <label
                      htmlFor="ai-refine-tone"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      New tone
                    </label>
                    <select
                      id="ai-refine-tone"
                      value={refineTone}
                      onChange={(event) =>
                        setRefineTone(event.target.value as AiTone)
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm capitalize dark:border-slate-700 dark:bg-slate-900"
                    >
                      {AI_TONES.map((tone) => (
                        <option key={tone} value={tone}>
                          {tone}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
              </div>

              <button
                type="button"
                onClick={handleRefine}
                disabled={isLoading}
                className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {isLoading ? 'Refining...' : 'Refine Draft'}
              </button>

              {refineResult ? (
                <div className="space-y-2.5 pt-2">
                  {refineResult.results.map((text, index) => {
                    const key = `ref-${index}`;
                    return (
                      <div
                        key={key}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <p className="whitespace-pre-wrap text-sm text-slate-800 dark:text-slate-200">
                          {text}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-slate-500 dark:text-slate-400">
                            {text.length} / {refineResult.maxCharacterLimit}{' '}
                            chars
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopy(key, text)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 font-medium hover:bg-white dark:border-slate-700 dark:hover:bg-slate-800"
                            >
                              {copiedKey === key ? (
                                <Check className="h-3 w-3" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              {copiedKey === key ? 'Copied' : 'Copy'}
                            </button>
                            <button
                              type="button"
                              onClick={() => requestUseContent(text)}
                              className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                            >
                              <ArrowDownLeft className="h-3 w-3" />
                              Use in Editor
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : null}

          {activeTab === 'adapt' ? (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Adapts your editor content (or topic from Generate) for each
                selected platform with tailored formatting and length.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                {SUPPORTED_PLATFORMS.map((platform) => (
                  <label
                    key={platform}
                    className="flex cursor-pointer items-center gap-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={adaptPlatforms.includes(platform)}
                      onChange={() => toggleAdaptPlatform(platform)}
                      className="h-4 w-4 rounded border-slate-300"
                    />
                    <span>
                      {PLATFORM_CONFIG[platform].label} (max{' '}
                      {PLATFORM_CONFIG[platform].maxContentLength})
                    </span>
                  </label>
                ))}
                <select
                  aria-label="Adaptation tone"
                  value={adaptTone}
                  onChange={(event) =>
                    setAdaptTone(event.target.value as AiTone)
                  }
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm capitalize dark:border-slate-700 dark:bg-slate-900"
                >
                  {AI_TONES.map((tone) => (
                    <option key={tone} value={tone}>
                      {tone}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleAdapt}
                disabled={isLoading}
                className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {isLoading ? 'Adapting...' : 'Adapt Content'}
              </button>

              {adaptResult ? (
                <div className="space-y-2.5 pt-2">
                  {adaptResult.adaptations.map((adaptation) => {
                    const key = `adapt-${adaptation.platform}`;
                    return (
                      <div
                        key={key}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-900"
                      >
                        <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {PLATFORM_CONFIG[adaptation.platform].label}
                        </p>
                        <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-800 dark:text-slate-200">
                          {adaptation.content}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-slate-500 dark:text-slate-400">
                            {adaptation.content.length} /{' '}
                            {adaptation.maxCharacterLimit} chars
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopy(key, adaptation.content)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 font-medium hover:bg-white dark:border-slate-700 dark:hover:bg-slate-800"
                            >
                              {copiedKey === key ? (
                                <Check className="h-3 w-3" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              {copiedKey === key ? 'Copied' : 'Copy'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                requestUseContent(adaptation.content)
                              }
                              className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                            >
                              <ArrowDownLeft className="h-3 w-3" />
                              Use in Editor
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
