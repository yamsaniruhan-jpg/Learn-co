# Learning Studio assessment grading integrity

## Finding
Contest submission previously resolved each issued question inside the grading loop and skipped a question if its bank record could not be resolved. That could produce a partial review and calculate accuracy against fewer questions than the contest originally issued.

## Change
The submit route now resolves the complete issued question set before claiming/removing the active contest or recording any attempt. If any item is unavailable, it returns `409 CONTEST_QUESTION_UNAVAILABLE` without consuming the contest or recording a partial score. Grading then uses the pre-resolved set, preserving the issued question count.

## Regression coverage
An API test verifies that a completed contest with unanswered questions still returns one review per issued question and a zero correct count.

## Verification boundaries
Tests have been added but not executed in this environment. Review GitHub Actions before merging. No production deployment or billing changes are included.
