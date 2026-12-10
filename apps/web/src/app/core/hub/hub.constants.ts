/**
 * Model identifiers the upstream API expects. They are protocol values, never
 * shown to a customer: the pages render the translated labelKey instead, so the
 * operator's own brand is the only one the workspace displays.
 */
export interface HubModelOption {
  readonly value: string;
  readonly labelKey: string;
}

/** Speech synthesis models. An unset value lets the platform pick by language. */
export const TTS_MODEL_OPTIONS: readonly HubModelOption[] = [
  { value: 'echocall-flash-lite', labelKey: 'user.models.tts.fastest' },
  { value: 'echocall-flash', labelKey: 'user.models.tts.fast' },
  { value: 'echocall-ultra', labelKey: 'user.models.tts.premium' },
  { value: 'echocall-multilingual', labelKey: 'user.models.tts.multilingual' },
];

/**
 * Reasoning models available to agents and chatbots. The service stores them
 * lowercase since API 1.39; older agents may still carry another casing, which
 * canonicalLlmModel maps onto these values so the select shows them.
 */
export const LLM_MODEL_OPTIONS: readonly HubModelOption[] = [
  { value: 'echocall-voice', labelKey: 'user.models.llm.conversation' },
  { value: 'echocall-smart', labelKey: 'user.models.llm.knowledge' },
];

export const DEFAULT_VOICE_LLM_MODEL = 'echocall-voice';
export const DEFAULT_CHAT_LLM_MODEL = 'echocall-smart';

/** The option value for a stored model, whatever its casing; other ids pass through. */
export function canonicalLlmModel(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  const lower = value.trim().toLowerCase().replace('_', '-');
  return LLM_MODEL_OPTIONS.some((o) => o.value === lower) ? lower : value;
}
