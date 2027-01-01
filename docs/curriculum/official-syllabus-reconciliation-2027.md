# Official syllabus and PYQ reconciliation register (2027 cycle)

This register is deliberately evidence-led. A curriculum chapter existing in LearnCo is not, by itself, proof that every official syllabus bullet is covered. Statuses below describe the reconciliation work, not learner readiness.

## Official source register

| Track | Primary source | Current source status | LearnCo reconciliation status |
|---|---|---|---|
| JEE Main 2027 Paper 1 | NTA official 2027 syllabus page: https://jeemain.nta.nic.in/document/syllabus-2027/ (accessible PDF linked on that page) and official documents index https://jeemain.nta.nic.in/documents/ | Published for 2027; includes separate Mathematics, Physics and Chemistry unit lists. | **Partial**. Mathematics has a 14-unit crosswalk in the existing scope audit, but every subtopic still needs item-level evidence. Physics and Chemistry need complete unit/subtopic crosswalks and gap closure. |
| JEE Advanced 2027 | Official 2027 syllabus page: https://jeeadv.ac.in/syllabus.html | The 2027 site exists, but its syllabus page currently says “Coming soon”; do not silently treat the 2026/2025 syllabus as the 2027 syllabus. | **Pending official 2027 syllabus publication**. The 2027 syllabus page currently states “Coming soon”. Use the latest published prior-year syllabus only as a clearly labelled provisional baseline. |
| JEE Advanced prior-year papers | Official archive: https://jeeadv.ac.in/archive.html | Official papers are listed for 2023–2026. | **Partial**. Existing selected questions must remain labelled by year, paper, question number and answer-key verification; archive-wide ingestion and reconciliation remain open. |
| NSE / INO Physics, Chemistry, Biology and Junior Science | HBCSE official syllabus: https://olympiads.hbcse.tifr.res.in/syllabus/ | HBCSE states senior-secondary scope for NSEP/INPhO, NSEC/INChO and NSEB/INBO, and secondary-level scope for NSEJS/INJSO. | **Partial**. Existing subject mappings are not yet a line-by-line official syllabus audit. Practical and experimental competencies must be mapped separately. |
| IOQM / RMO / INMO | HBCSE official syllabus: https://olympiads.hbcse.tifr.res.in/syllabus/ | HBCSE describes NCERT VIII–X foundations and emphasis areas including algebra, geometry, combinatorics and number theory, with increasing difficulty. | **Partial**. The LearnCo Olympiad taxonomy is an authored mapping, not a verbatim official syllabus. Proof-writing coverage and historical paper coverage need separate verification. |
| CBSE | Official 2026–27 curriculum portal: https://cbseacademic.nic.in/curriculum_2027.html (Classes IX–X and XI–XII subject documents) | Class IX–X curriculum introduces separate standard and optional advanced levels for Mathematics and Science from 2026–27; senior-secondary subject documents are published separately. See the official secondary curriculum introduction and subject PDFs linked from the portal. | **Pending subject-by-subject reconciliation** for the requested classes and subjects. The new IX–X advanced-level additions must not be conflated with the compulsory standard syllabus. |

## JEE Main 2027 Paper 1 unit register

The structured unit-level crosswalk is maintained at
[`jee-main-2027-unit-crosswalk.json`](./jee-main-2027-unit-crosswalk.json).
It records all 54 official Paper 1 unit headings (14 Mathematics, 20 Physics,
20 Chemistry) against current LearnCo chapter IDs. The source is the official
NTA-hosted 2027 syllabus PDF:
https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/20261024683680768.pdf

This is deliberately a **chapter-level baseline**, not a completed subtopic
crosswalk. Every entry remains `partial` until each official syllabus bullet
has one or more concept IDs and checked lesson/assessment evidence. Physics
Experimental Skills additionally require explicit practical-procedure,
observation and data-interpretation evidence.

## Historical JEE Advanced source register

The code-level `JEE_ADVANCED_OFFICIAL_PAPER_REGISTER` enumerates Paper 1 and Paper 2
for every year currently listed by the official archive (2007–2026). Each row
records the official archive URL and explicitly starts with question ingestion
and final-key verification marked `not-yet-audited`, with zero verified
questions. This is a source-discovery index, not a claim that 40 papers have
been transcribed or answer-key checked. Question-level entries may be promoted
only after the exact official paper and the corresponding final key have both
been inspected. Copyrighted question text is not bulk-copied into this index.

## Required reconciliation rules

1. Capture the exact official source URL, document title, academic/exam cycle, publication/update date and retrieval date.
2. Break each official unit into its smallest assessable syllabus statements. Map each statement to one or more LearnCo concept IDs.
3. Use only these statuses: `covered`, `partial`, `missing`, `not_applicable`, or `pending_official_publication`.
4. A `covered` status requires a concept lesson and a checked assessment item. For practical/experimental requirements, it also requires an explicit practical skill or experiment mapping.
5. Never infer coverage from chapter titles alone. Keep exam-specific scope separate; do not assign every STEM concept to every exam track.
6. Do not label an authored practice item as a PYQ. A PYQ requires an official question-paper source, year, paper/session, question number, and answer-key provenance. Record whether wording is verbatim, paraphrased or translated.
7. For historical answer keys, prefer the official final key. If the official key is unavailable, mark the answer as `unverified` and do not use it as an authoritative grading key.
8. Re-run curriculum integrity, subject/track scoping, answer-key self-grading, timed assessment lifecycle and adaptive progression tests after each reconciliation batch.

## Outstanding work

- Complete all JEE Main 2027 unit-to-concept mappings for Physics, Chemistry and Mathematics; resolve every `partial` and `missing` item.
- Reconcile JEE Advanced against its official 2027 syllabus when published. Until then, label any 2026-based mapping provisional.
- Reconcile CBSE subject curricula for the requested class levels, preserving the distinction between compulsory Standard Mathematics/Science and optional Advanced Mathematics/Science in Classes IX–X from 2026–27.
- Complete HBCSE/IAPT Olympiad mappings, including practical competencies where applicable.
- Ingest and verify historical papers in batches from official archives; never generate synthetic questions and label them as PYQs.
- Add a machine-readable coverage record and tests that fail when a syllabus statement is untracked or a claimed `covered` item has no mapped concept and assessment evidence.

**Current conclusion:** syllabus reconciliation and historical PYQ coverage are not complete. This register prevents provisional mappings from being presented as official completion. For CBSE Classes IX–X, the 2026–27 curriculum introduction explicitly distinguishes the compulsory common Standard syllabus from optional Advanced Mathematics and Advanced Science; curriculum imports must preserve that distinction. Official reference: https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart1/Curriculum_SecP1_2026-27.pdf
