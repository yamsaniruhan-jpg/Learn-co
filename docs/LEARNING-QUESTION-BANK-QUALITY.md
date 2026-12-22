# Learning Studio question-bank quality

## Findings
Creator Studio quiz transfer checked for a valid answer but allowed repeated answer choices and duplicate prompts within one quiz. The question-bank listing also concatenated imported and editorial questions without collapsing equivalent prompts, so learners could encounter the same question twice.

## Changes
- Reject imported quiz prompts over 2,000 characters and answer choices outside 2–8 options or over 500 characters.
- Reject answer choices that become identical after Unicode normalization, case folding, and punctuation/whitespace normalization.
- Reject duplicate prompts within one imported quiz using the same normalization approach.
- Deduplicate question-bank listings by subject, question type, and normalized prompt.
- Prefer the verified editorial question when an imported question duplicates it; otherwise retain the higher-trust record.

## Regression coverage
API tests cover duplicate prompts and duplicate answer choices during Creator Studio quiz import.

## Boundaries
These checks detect structural duplicates, not semantically similar questions or incorrect answer keys. They do not claim editorial correctness verification. No billing changes, merge, or production deployment.
