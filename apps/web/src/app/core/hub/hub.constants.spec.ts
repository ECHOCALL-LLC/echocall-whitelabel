import { canonicalLlmModel, DEFAULT_CHAT_LLM_MODEL, DEFAULT_VOICE_LLM_MODEL } from './hub.constants';

describe('canonicalLlmModel', () => {
  it('maps any casing of a known model onto its option value', () => {
    expect(canonicalLlmModel('EchoCall-Voice', DEFAULT_CHAT_LLM_MODEL)).toBe('echocall-voice');
    expect(canonicalLlmModel('ECHOCALL_SMART', DEFAULT_VOICE_LLM_MODEL)).toBe('echocall-smart');
    expect(canonicalLlmModel('echocall-voice', DEFAULT_CHAT_LLM_MODEL)).toBe('echocall-voice');
  });

  it('falls back when nothing is stored and keeps unknown ids', () => {
    expect(canonicalLlmModel(null, DEFAULT_VOICE_LLM_MODEL)).toBe('echocall-voice');
    expect(canonicalLlmModel(undefined, DEFAULT_CHAT_LLM_MODEL)).toBe('echocall-smart');
    expect(canonicalLlmModel('qwen3-30b-a3b', DEFAULT_VOICE_LLM_MODEL)).toBe('qwen3-30b-a3b');
  });
});
