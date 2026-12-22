# Creator Studio AI output integrity

## Scope
This phase strengthens server-side validation of AI-generated quiz and flashcard artifacts. It does not change model providers, prompt templates, billing, or deployment configuration.

## Changes
- Reject non-object structured AI responses with a typed `AI_PARSE_ERROR`.
- Quiz items must contain a non-empty question and explanation, exactly four non-empty answer options, and an integer answer index within the options array.
- Flashcards must contain non-empty front and back content.
- Remove generic placeholder substitution for missing quiz answers, answer keys, explanations, and flashcard text. Incomplete model output now fails clearly instead of being saved as plausible-looking but unusable learning content.
- Preserve safe defaults only for optional metadata such as IDs, Bloom level, difficulty label, hints, and tags.

## Regression coverage
Unit-level tests exercise invalid answer indexes, missing quiz options, incomplete flashcards, valid quiz output, and non-object model responses.

## Verification boundaries
Tests are committed but have not been run in this environment. Review the GitHub Actions results before merging. No production deployment or billing changes are included.
