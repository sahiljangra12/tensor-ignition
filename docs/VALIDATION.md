# Validation

| What | Compared with | Rule | Result, 29 December 2026 |
|---|---|---|---|
| Distribution functions | SciPy 1.18.1 and R 4.3.3 | 1e-9 relative | agree |
| Tests, intervals, least squares, PCA | SciPy, statsmodels 0.15.0, R | 1e-9 (p-values 1e-7) | agree |
| Logistic regression | statsmodels, R | 1e-7 for coefficients, 1e-5 for p-values | agree |
| Least squares on Longley | NIST certified values | 1e-7 | agree |
| Ridge, lasso, trees, neighbours, k-means, metrics | scikit-learn 1.9.1 | 1e-6 or better | agree |
| Network loss and gradient | Complex-step differentiation | 1e-9 | agree |
| Digit model in the browser | scikit-learn's own probabilities on 40 test images | 1e-3 (weights are stored with 5 decimals) | agree |
| 29 benchmark answers | Python and engine, separately | 1e-8 | agree |
| 14 benchmark answers | Running the code shown | exact output | done |
| 52 benchmark answers based on judgement | A human reviewer | | **not done** |
| Studies 001 and 002 | scikit-learn, own random numbers | rule in the protocol | 44 of 44 agree. The network in 002 has no second implementation |
| Calculators' Python code | Executed, same result | 1e-6, simulations looser | agree |

Random forests are not compared tree by tree, since two implementations draw different samples. Study 002 compares their accuracy.
None of this is peer review. Repeat it with `make reference` and `make validate`.
