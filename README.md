# TensorIgnition

**Igniting machine intelligence.** Browser-local AI and scientific computing labs with verified numbers. A division of [Sahil Lab](https://sahillab.com/).

Live site: <https://sahiljangra12.github.io/tensor-ignition/>

## What is here

| Part | Where | State |
|---|---|---|
| Statistics, models, small neural networks, data handling, scoring | `src/engine/` | Checked against SciPy, statsmodels, scikit-learn, R and NIST |
| AI Lab: 19 experiments and a neural network lab | `src/lab/`, `src/pages/neural-lab.astro` | Working |
| Workbench, calculators, playground, workflows | `src/lib/`, `src/pages/` | Working |
| Benchmarks: 130 questions in 6 suites | `benchmarks/` | Version 1.0.0. Judgement items await human review |
| Studies TI-2026-001 to 003 | `research/` | Not peer reviewed |
| One trained model, TI Digits | `training/`, `models/registry/` | Trained and tested once |
| Connection to AI model providers | `src/lib/providers.ts` | Interface only. Nothing is connected |

No language model runs on the site or has been evaluated.

## Run it

Needs Node.js 22.18 or newer, Python 3.13 and, for `make reference`, R with `jsonlite`.

```bash
make setup
npm run dev                                 # local site
make validate                               # types, tests, published examples
make reference                              # new reference values from Python and R
make benchmark                              # local systems on all questions
make reproduce EXPERIMENT=TI-2026-001
make e2e                                    # browser tests
```

Use the engine without the site: `node examples/quickstart.ts`.

## More

[Status](docs/STATUS.md) · [Validation](docs/VALIDATION.md) · [Limits](docs/LIMITS.md) · [Operations and costs](docs/OPERATIONS.md) · [Decisions](docs/DECISIONS.md) · [Links to other divisions](docs/INTEGRATIONS.md) · [Data licences](DATA-LICENSES.md) · [Model licences](MODEL-LICENSES.md) · [Changes](CHANGELOG.md)
