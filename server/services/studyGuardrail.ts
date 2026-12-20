import {
  STUDY_ONLY_ERROR_CODE,
  STUDY_ONLY_JSON_POLICY,
  STUDY_ONLY_REFUSAL_MESSAGE,
  STUDY_ONLY_SYSTEM_POLICY,
  STUDY_RESTRICTED_MARKER,
  containsStudyRestrictionMarker,
  couldBeStudyRestrictionPrefix,
  evaluateStudyRelevance,
  extractStudyRestrictionErrorFromPayload,
  isStudyRestrictionErrorMessage,
  type StudyRelevanceOptions,
} from '../../src/utils/studyGuardrail';

export {
  STUDY_ONLY_ERROR_CODE,
  STUDY_ONLY_JSON_POLICY,
  STUDY_ONLY_REFUSAL_MESSAGE,
  STUDY_ONLY_SYSTEM_POLICY,
  STUDY_RESTRICTED_MARKER,
  containsStudyRestrictionMarker,
  couldBeStudyRestrictionPrefix,
  evaluateStudyRelevance,
  extractStudyRestrictionErrorFromPayload,
  isStudyRestrictionErrorMessage,
};

export class AiStudyPolicyError extends Error {
  statusCode = 403;
  code: string;
  reason?: string;

  constructor(message = STUDY_ONLY_REFUSAL_MESSAGE, reason?: string) {
    super(message);
    this.name = 'AiStudyPolicyError';
    this.code = STUDY_ONLY_ERROR_CODE;
    this.reason = reason;
  }
}

export function assertStudyQueryAllowed(
  input: string | Array<string | undefined | null>,
  options?: StudyRelevanceOptions
): void {
  const verdict = evaluateStudyRelevance(input, options);
  if (!verdict.allowed) {
    throw new AiStudyPolicyError(verdict.message || STUDY_ONLY_REFUSAL_MESSAGE, verdict.reason);
  }
}

export function assertStudyModelTextAllowed(rawText?: string | null): void {
  if (!rawText) return;
  if (containsStudyRestrictionMarker(rawText)) {
    throw new AiStudyPolicyError(STUDY_ONLY_REFUSAL_MESSAGE, 'model_policy_refusal');
  }
}

export function assertStudyPayloadAllowed(parsed: any): void {
  const restrictionMsg = extractStudyRestrictionErrorFromPayload(parsed);
  if (restrictionMsg) {
    throw new AiStudyPolicyError(restrictionMsg, 'model_json_policy_refusal');
  }
}

export function injectStudyPolicySystemPrompt(
  basePrompt?: string,
  options?: { jsonMode?: boolean }
): string {
  const directive = options?.jsonMode ? STUDY_ONLY_JSON_POLICY : STUDY_ONLY_SYSTEM_POLICY;
  const trimmed = (basePrompt || '').trim();
  if (!trimmed) return directive;
  if (trimmed.includes('STRICT STUDY-ONLY GUARDRAIL')) return trimmed;
  return `${directive}\n\n${trimmed}`;
}
