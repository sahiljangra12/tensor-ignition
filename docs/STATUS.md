# Status, 29 December 2026

Labels mean exactly what they say. *Tested* means an automatic test covers it. *Verified* means it was compared with something independent.

| Part | Status |
|---|---|
| Numerical engine | Implemented, tested, verified |
| AI Lab (19 experiments), neural network lab | Implemented, tested. Python examples run |
| Workbench, calculators, playground, workflows | Implemented, tested |
| Digit model TI Digits 1.0.0 | Training completed, tested once: 348 of 360 |
| Benchmarks 1.0.0 | Implemented, run on 4 local systems. Judgement answers: review required |
| Language model evaluations | Blocked: no approved access or budget |
| Studies 001, 002 | Computed twice (002 in part). Review required |
| Study 003 | Measured on one device. Review required |
| Provider interface | Implemented and tested with a stand-in. Not connected |
| Local language models | Not started |
| Data AI Studio page | Facts read from its repository. Screenshot from its real code |
| SYNTAX page | Facts read from its test report. No download, as none is released |
| Site, automation | See [operations](OPERATIONS.md) |

## Next
1. A person with statistical training reviews the 52 judgement answers.
2. January study: decide on access to AI models and a budget, or ask a provider for research credits.
3. More benchmark questions, multi-turn ones first.
4. A test with real phones and a screen reader.
5. Excel files in the workbench.
6. Study 001 with correlated columns and larger samples.

## Evidence for 0.1.0
- Deployment run 52607335861: 132 unit and numerical tests, 54 browser tests in Chromium, Firefox and WebKit (core journeys in the last two), 57 of 57 live pages. All passed, none skipped.
- Maintenance run 52608173282: references recomputed with Python and R, studies repeated, references looked up. Passed.
- Lighthouse 13.9.1, phone settings, local build, 11 pages: performance 96 to 100, accessibility, best practices and SEO 100. Laboratory values, not measured on visitors.
- Isolation: commits went to this repository only. Data AI Studio, SYNTAX and AsankhOrbit were read, not written. No DNS, CNAME, Netlify or key was touched.
