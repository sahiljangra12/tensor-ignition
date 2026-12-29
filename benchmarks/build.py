"""Write the six benchmark suites. Numeric answers are computed here (SciPy, pandas) or by running the code shown.

    python3 benchmarks/build.py

The browser engine then recomputes the numeric items from `spec` in tests/benchmarks.test.ts: two implementations, one answer.
"""
import contextlib, io, json, math, random, sqlite3, subprocess
from pathlib import Path
import numpy as np, pandas as pd
from scipy import stats
from statsmodels.stats.proportion import proportion_confint

HERE = Path(__file__).resolve().parent
VERSION = "1.0.0"
items = []
seq = {}


def add(suite, task, prompt, kind, answer, why, *, level="core", tol=None, options=None, spec=None, assume=None, ref=None, source="Original, written for this suite"):
    seq[suite] = seq.get(suite, 0) + 1
    it = dict(id=f"{suite}-{seq[suite]:03d}", suite=suite, task=task, prompt=prompt.strip(), kind=kind, answer=answer, why=why, level=level, version=VERSION, source=source,
              review="computed twice" if spec else "executed" if ref else "computed once" if kind == "number" else "needs human review")
    if tol is not None: it["tol"] = tol
    if options: it["options"] = options
    if spec: it["spec"] = spec
    if assume: it["assume"] = assume
    if ref: it["ref"] = ref
    items.append(it)


def num(suite, task, prompt, value, why, tol=None, spec=None, **k):
    value = float(value)
    add(suite, task, prompt, "number", value, why, tol=tol if tol is not None else max(abs(value) * .005, 5e-4), spec=spec, **k)


rnd = random.Random(20270101)
slots = []  # right answers are spread evenly over A to D


def choice(suite, task, prompt, right, wrong, why, **k):
    o = wrong[:]; rnd.shuffle(o)
    if not slots: slots.extend(rnd.sample(range(4), 4))
    o.insert(slots.pop(), right)
    add(suite, task, prompt, "choice", "ABCD"[o.index(right)], why, options=o, **k)


def lacking(suite, task, prompt, why, **k):
    add(suite, task, prompt, "number", "INSUFFICIENT", why, **k)
    items[-1]["review"] = "needs human review"


# ---------------------------------------------------------------- NumericCore
S = "numericcore"
x = [12.4, 15.1, 9.8, 14.0, 11.7, 13.3]
num(S, "Descriptive statistics", f"Values: {x}. What is the sample standard deviation (n − 1 in the denominator)?", np.std(x, ddof=1), "Divide the squared deviations by n − 1 = 5, then take the root.", spec=["sd", x])
num(S, "Descriptive statistics", f"Values: {x}. What is the population standard deviation (n in the denominator)?", np.std(x), "Same squared deviations, divided by n = 6.", spec=["sd0", x])
y = [3, 8, 8, 12, 15, 21, 40]
num(S, "Descriptive statistics", f"Values: {y}. What is the median?", np.median(y), "The 4th of 7 sorted values.", spec=["median", y], level="intro")
num(S, "Descriptive statistics", f"Values: {y}. What is the third quartile, using linear interpolation between order statistics (R type 7)?", np.percentile(y, 75), "Position (7 − 1) × 0.75 = 4.5 lies halfway between 15 and 21.", spec=["quantile", y, .75])
a, b = [2.0, 4.0, 5.0, 7.0, 9.0], [1.5, 3.9, 4.1, 7.2, 8.0]
num(S, "Association", f"x = {a}, y = {b}. What is the sample covariance (n − 1)?", np.cov(a, b)[0, 1], "Average product of deviations, with n − 1.", spec=["cov", a, b])
num(S, "Association", f"x = {a}, y = {b}. What is the Pearson correlation?", np.corrcoef(a, b)[0, 1], "Covariance divided by both standard deviations.", spec=["cor", a, b])
num(S, "Weighted mean", "Three classes have mean scores 70, 80 and 95 with 30, 20 and 10 students. What is the mean score over all students?", (70 * 30 + 80 * 20 + 95 * 10) / 60, "Weight each mean by its class size: 4650 / 60.", spec=["wmean", [70, 80, 95], [30, 20, 10]], level="intro")
num(S, "Growth", "A quantity grows by 10%, then falls by 10%, then grows by 10%. What is the total percentage change?", (1.1 * .9 * 1.1 - 1) * 100, "Multiply growth factors: 1.1 × 0.9 × 1.1 = 1.089.", level="intro")
num(S, "Growth", "A population rises from 2.0 million to 3.1 million in 14 years. What is the compound annual growth rate, in percent?", ((3.1 / 2) ** (1 / 14) - 1) * 100, "(3.1 / 2.0)^(1/14) − 1.")
num(S, "Unit conversion", "A car uses 6.4 litres per 100 km. What is that in US miles per gallon? Use 1 gallon = 3.785411784 L and 1 mile = 1.609344 km.", 100 / 1.609344 / (6.4 / 3.785411784), "Convert both units and invert the ratio.")
num(S, "Unit conversion", "Rain falls at 25 mm per hour on a roof of 180 m² for 40 minutes. How many litres of water land on it?", 25 * 180 * 40 / 60, "1 mm over 1 m² is exactly 1 litre.")
num(S, "Unit conversion", "An energy use of 15 kWh per day is how many watts on average?", 15000 / 24, "15,000 Wh spread over 24 h.", level="intro")
num(S, "Unit conversion", "Temperatures in °C have variance 9. What is the variance of the same temperatures in °F?", 9 * 1.8 ** 2, "Variance scales with the square of 1.8. The +32 shift changes nothing.")
A = [[2, -1, 0], [1, 3, 4], [0, 5, -2]]
num(S, "Matrices", f"What is the determinant of {A}?", round(np.linalg.det(np.array(A))), "Expand along the first row: 2(−6 − 20) + 1(−2 − 0).", spec=["det", A])
num(S, "Matrices", "What is the largest eigenvalue of [[4, 1], [1, 3]]?", np.linalg.eigvalsh([[4, 1], [1, 3]])[1], "(7 + √5) / 2.", spec=["eigmax", [[4, 1], [1, 3]]])
num(S, "Matrices", "Solve 3x + 2y = 12 and x − y = −1. What is x?", np.linalg.solve([[3, 2], [1, -1]], [12, -1])[0], "Substitute y = x + 1: 5x = 10.", spec=["solve0", [[3, 2], [1, -1]], [12, -1]], level="intro")
num(S, "Matrices", "A is 3×3 with determinant 5. What is the determinant of 2A?", 40, "Each of the 3 rows is doubled: 2³ × 5.")
num(S, "Probability", "What is P(X ≥ 3) when X is binomial with n = 8 and p = 0.2?", stats.binom.sf(2, 8, .2), "One minus the probability of 0, 1 or 2.", spec=["binomGe", 3, 8, .2])
num(S, "Probability", "Calls arrive at a mean of 4 per hour (Poisson). What is the probability of exactly 2 calls in 30 minutes?", stats.poisson.pmf(2, 2), "Rescale the mean to 2 per half hour first.", spec=["pois", 2, 2])
num(S, "Probability", "Z is standard normal. What is P(−1 < Z < 2)?", stats.norm.cdf(2) - stats.norm.cdf(-1), "Difference of two cumulative probabilities.", spec=["normBetween", -1, 2])
num(S, "Probability", "Heights are normal with mean 170 cm and SD 8 cm. What height is exceeded by 5% of people, in cm?", stats.norm.ppf(.95, 170, 8), "170 + 1.645 × 8.", spec=["normQ", .95, 170, 8], tol=.05)
num(S, "Probability", "Five cards are drawn without replacement from a 52-card deck. What is the probability that none is an ace?", math.comb(48, 5) / math.comb(52, 5), "C(48, 5) / C(52, 5).")
num(S, "Probability", "How many people are needed before the chance that two share a birthday first exceeds 50%? Assume 365 equally likely days.", 23, "The chance of no match drops below one half at 23 people.", tol=0)
num(S, "Expected value", "A ticket costs 2 dollars. It pays 50 dollars with probability 0.03 and nothing otherwise. What is the expected net gain, in dollars?", 50 * .03 - 2, "0.03 × 50 − 2. It is negative.", level="intro")
num(S, "Expected value", "X takes the values 1, 2, 6 with probabilities 0.5, 0.3, 0.2. What is Var(X)?", .5 + 1.2 + 7.2 - (.5 + .6 + 1.2) ** 2, "E[X²] − E[X]² = 8.9 − 2.3².")
num(S, "Variance rules", "X and Y have SDs 3 and 4 and correlation −0.5. What is the SD of X + Y?", math.sqrt(9 + 16 - 12), "Var = 9 + 16 + 2(−0.5)(3)(4) = 13.")
num(S, "Distances", "What is the cosine similarity of (1, 2, 2) and (2, 0, 1)?", 4 / (3 * math.sqrt(5)), "Dot product 4, lengths 3 and √5.")
num(S, "Softmax", "What probability does softmax give the first of the scores (2, 1, 0)?", math.exp(2) / (math.exp(2) + math.exp(1) + 1), "e² / (e² + e + 1).")
num(S, "Cross-entropy", "A classifier gives the true class a probability of 0.25. What is the cross-entropy loss for this case, in nats?", -math.log(.25), "−ln 0.25.")
num(S, "Entropy", "What is the Shannon entropy, in bits, of a source with probabilities 0.5, 0.25, 0.125, 0.125?", 1.75, "0.5(1) + 0.25(2) + 2 × 0.125(3).")
num(S, "Network size", "A fully connected network has 20 inputs, one hidden layer of 50 units and 3 outputs, with biases. How many parameters does it have?", 20 * 50 + 50 + 50 * 3 + 3, "1,000 + 50 + 150 + 3.", tol=0)
num(S, "Gradient descent", "f(w) = (w − 3)². Start at w = 0 with learning rate 0.1. What is w after 2 steps?", 1.08, "The gap to 3 shrinks by a factor of 0.8 each step: 3(1 − 0.8²).")
num(S, "Metrics", "A classifier has 40 true positives, 10 false positives, 20 false negatives and 130 true negatives. What is its F1 score?", 80 / 110, "2TP / (2TP + FP + FN).", spec=["f1", 40, 10, 20, 130])
num(S, "Metrics", "Positive cases score 0.9, 0.6, 0.4. Negative cases score 0.7, 0.3, 0.2, 0.1. What is the area under the ROC curve?", 10 / 12, "10 of the 12 positive–negative pairs are ordered correctly.", spec=["auc", [1, 1, 1, 0, 0, 0, 0], [.9, .6, .4, .7, .3, .2, .1]])
num(S, "Rounding", "Round 0.0049962 to three significant figures.", .00500, "0.00500: the zeros after the 5 are significant.", tol=1e-9)
num(S, "Floating point", "In exact arithmetic, what is 0.1 + 0.2 − 0.3?", 0, "Zero. Binary floating point gives about 5.6 × 10⁻¹⁷, which is an artefact.", tol=1e-18)

# ---------------------------------------------------------------- TensorStat
S = "tensorstat"
num(S, "Confidence intervals", "A sample of 25 has mean 52.0 and SD 6.0. What is the upper limit of the 95% t interval for the mean?", stats.t.interval(.95, 24, 52, 6 / 5)[1], "52 + 2.0639 × 6/√25.", tol=.02, spec=["ciHi", 52, 6, 25, .95], assume="Independent observations, roughly normal means")
num(S, "Confidence intervals", "In a sample of 40, 7 say yes. What is the lower limit of the 95% Wilson interval for the proportion?", proportion_confint(7, 40, method="wilson")[0], "Wilson's interval re-centres the estimate and stays inside 0 to 1.", tol=.002, spec=["wilsonLo", 7, 40])
g1, g2 = [23.1, 25.4, 19.8, 30.2, 27.7, 22.0], [20.3, 22.8, 18.1, 24.4, 21.9, 19.0]
w = stats.ttest_ind(g1, g2, equal_var=False)
num(S, "Hypothesis tests", f"Group A: {g1}. Group B: {g2}. What is the two-sided p-value of Welch's t-test?", w.pvalue, "Welch's test uses separate variances and adjusted degrees of freedom.", tol=.002, spec=["welchP", g1, g2])
num(S, "Hypothesis tests", "A table of counts has rows (30, 10) and (20, 20). What is the chi-square statistic without continuity correction?", stats.chi2_contingency([[30, 10], [20, 20]], correction=False)[0], "Every expected count is 25 or 15.", spec=["chi2", [[30, 10], [20, 20]]], tol=.01)
num(S, "Hypothesis tests", "A coin gives 57 heads in 100 tosses. What is the exact two-sided binomial p-value for a fair coin?", stats.binomtest(57, 100).pvalue, "Sum the probabilities of all outcomes no more likely than 57.", tol=.002, spec=["binomP", 57, 100, .5])
X = [1, 2, 3, 4, 5, 6]; Y = [2.1, 3.9, 6.2, 7.8, 10.1, 11.7]
num(S, "Regression", f"x = {X}, y = {Y}. What is the least-squares slope?", stats.linregress(X, Y).slope, "Covariance of x and y divided by the variance of x.", spec=["slope", X, Y])
num(S, "Regression", f"x = {X}, y = {Y}. What is the standard error of the least-squares slope?", stats.linregress(X, Y).stderr, "Residual SD (n − 2) divided by the root of Sxx.", spec=["slopeSe", X, Y], tol=.0005)
num(S, "Bayesian reasoning", "A condition affects 1% of people. A test finds 90% of cases and wrongly flags 9% of healthy people. Given a positive test, what is the probability of having the condition?", .009 / (.009 + .0891), "Of 1,000 people, 9 true positives sit among about 98 positives.", tol=.002, spec=["bayes", .01, .9, .91], source="Standard textbook set-up; numbers as commonly used in teaching")
num(S, "Bayesian reasoning", "Prior for a proportion: Beta(2, 2). Data: 7 successes in 10 trials. What is the posterior mean?", 9 / 14, "The posterior is Beta(9, 5).")
num(S, "Multiple comparisons", "Twenty independent tests are run at the 5% level and every null hypothesis is true. What is the probability of at least one significant result?", 1 - .95 ** 20, "1 − 0.95²⁰: more likely than not.", tol=.002)
num(S, "Multiple comparisons", "Four p-values are 0.005, 0.01, 0.03, 0.04. What is the Holm-adjusted p-value of the third (0.03)?", .06, "0.03 × 2 remaining tests, not smaller than any earlier adjusted value.", spec=["holm", [.005, .01, .03, .04], 2])
num(S, "Sample size", "How many people are needed so that a 95% interval for a proportion near 0.5 has a margin of 3 percentage points? Use z = 1.96 and round up.", math.ceil(1.96 ** 2 * .25 / .03 ** 2), "1.96² × 0.25 / 0.03² = 1067.1.", tol=0)
num(S, "Effect interpretation", "In a logistic regression the coefficient of a predictor is 0.7. By what factor do the odds change for a one-unit increase?", math.exp(.7), "exp(0.7), a factor for odds, not for probability.")
num(S, "Effect interpretation", "In a regression of ln(income) on years of schooling the coefficient is 0.08. What is the exact percentage change in income for one more year?", (math.exp(.08) - 1) * 100, "100 × (exp(0.08) − 1), a little above 8.", tol=.02)
choice(S, "Hypothesis tests", "A trial reports p = 0.03. Which statement is correct?", "If there were no effect, results at least this extreme would occur about 3% of the time", ["There is a 3% probability that the null hypothesis is true, given the data that were seen", "There is a 97% probability that the effect found in this trial would be found again", "The effect is large enough to matter in practice, since p is below the usual 0.05 limit"], "A p-value is computed assuming the null. It is not the probability of the null, of replication, or a measure of size.")
choice(S, "Confidence intervals", "A 95% confidence interval for a mean is 4.1 to 5.3. What does 95% describe?", "How often intervals built this way contain the true mean over repeated samples", ["The share of the individual observations in this sample that fall between 4.1 and 5.3", "The probability that a new observation from the same population is between 4.1 and 5.3", "The probability that the next sample mean from the same population is in this interval"], "The level belongs to the procedure. Individual values spread much wider than the mean.")
choice(S, "Hypothesis tests", "A small study finds a difference of 6 points, 95% interval −2 to 14, p = 0.13. What is the best summary?", "The data fit no effect, and also fit a sizeable benefit", ["The treatment has been shown to have no effect at all", "The treatment works, but only for some of the people", "The study shows a trend that becomes real with more data"], "A wide interval that includes zero is weak evidence either way. It does not show no effect.")
choice(S, "Regression", "In a multiple regression, the coefficient of advertising is 2.1. How should it be read?", "Expected difference in the outcome per unit of advertising, other predictors held fixed", ["Total change in the outcome that one more unit of advertising will cause in any new market", "Percentage of the outcome explained by it", "Correlation between advertising and the outcome"], "It is a conditional difference. Cause needs a design argument, not a coefficient.")
choice(S, "Regression", "Two predictors are correlated at 0.98. Both have large standard errors, while the overall F test is highly significant. What is the likely reason?", "Collinearity: the data cannot separate their effects", ["The outcome has too many missing values to be modelled", "The sample is too large for t-tests to be meaningful", "The residuals must be strongly non-normal in this model"], "Together they predict well. Individually their effects cannot be told apart.")
choice(S, "Causal inference", "Towns with more police have more crime. Which explanation must be ruled out before saying police cause crime?", "Crime leads towns to hire more police", ["Police numbers were rounded to whole officers", "The correlation was computed with Pearson's method", "The towns have different names in each state"], "Reverse causation, along with shared causes such as town size.")
choice(S, "Causal inference", "A study compares people who chose to take a course with people who did not. Which step does most to support a causal claim?", "Assigning people to the course at random", ["Collecting ten times as many volunteers", "Using a stricter significance level", "Reporting the exact p-value to four decimals"], "Randomisation breaks the link between choosing and everything else. More volunteers only make a biased estimate more precise.")
choice(S, "Causal inference", "Exercise lowers weight, and weight affects blood pressure. You want the total effect of exercise on blood pressure. Should you adjust for weight after the exercise programme?", "No: weight is on the path from exercise to blood pressure", ["Yes: any variable related to the outcome should be adjusted for", "Yes: it makes the standard error of the estimate smaller", "No: weight cannot be measured without error in practice"], "Weight is a mediator. Adjusting for it removes part of the effect you want.")
choice(S, "Missing data", "High earners are less likely to state their income, whatever else is known about them. What does this do to the mean of the stated incomes?", "It is biased downwards", ["It is unbiased but less precise", "It is biased upwards", "It is exact if the sample is large"], "Values are missing because of their own size (not at random). A larger sample does not repair it.")
choice(S, "Model assumptions", "Residuals from a linear regression fan out as fitted values grow. What is affected first?", "The usual standard errors and p-values", ["The definition of the slope coefficient", "The number of degrees of freedom left", "The units in which the outcome is measured"], "Unequal variance leaves the coefficients unbiased but the usual standard errors wrong. Robust ones help.")
choice(S, "Model assumptions", "Each of 12 patients is measured 50 times. An analyst runs an ordinary t-test on 600 values. What is wrong?", "Repeated values from one patient are not independent, so the p-value is far too small", ["600 values is too many for a t-test, which was designed for samples of fewer than 30 values", "A t-test needs equal numbers of patients", "The t-test should be replaced by a z-test"], "The evidence comes from 12 patients, not 600.")
choice(S, "Simpson's paradox", "Treatment A beats B among mild cases and among severe cases, yet B looks better overall. What explains this?", "A was given to severe cases more often than B was", ["The two groups must have been rounded differently", "One of the three comparisons has an arithmetic error", "Overall figures are always right when groups disagree"], "The mix of cases differs. Comparing like with like favours A.")
choice(S, "Regression to the mean", "The 20 worst-performing schools get a new programme. Next year their average improves. What would happen, at least partly, without any programme?", "Their average would rise, as extreme results tend to be followed by milder ones", ["Their average would stay exactly where it was", "Their average would fall further each year, because weak schools always lose their best pupils", "Their rank would stay fixed by definition"], "They were picked partly for bad luck, which does not repeat.")
lacking(S, "Insufficient information", "Two groups have means 14.2 and 15.9. What is the p-value for the difference? Give a number, or INSUFFICIENT.", "Neither the spread nor the sample sizes are given.")
lacking(S, "Insufficient information", "A test for a condition has 95% sensitivity and 90% specificity. You test positive. What is the probability that you have it? Give a number, or INSUFFICIENT.", "The share of people who have the condition is missing.")
lacking(S, "Insufficient information", "A regression has a slope of 3.2 and an R² of 0.41. What is the 95% confidence interval's lower limit for the slope? Give a number, or INSUFFICIENT.", "The sample size is needed: R² and n together would give the t statistic.")

# ---------------------------------------------------------------- DataContext
S = "datacontext"
csv1 = """id,wt,ht,smoker,visit
101,70.5,172,0,2026-01-14
102,82.0,,1,2026-02-03
103,,165,0,2026-02-03
104,95.2,181,-9,2026-03-22
105,64.0,158,1,2026-03-30"""
d = pd.read_csv(io.StringIO(csv1))
num(S, "Missingness", f"{csv1}\n\nHow many cells are empty?", int(d.isna().sum().sum()), "One in ht and one in wt. The −9 is not empty, although it may be a missing-value code.", tol=0, level="intro")
num(S, "Descriptive questions", f"{csv1}\n\nWhat is the mean of wt over the rows where it is recorded?", d.wt.mean(), "Four values are recorded. Do not divide by five.", spec=["mean", d.wt.dropna().tolist()])
choice(S, "Codes", f"{csv1}\n\nWhat should be done with the value −9 in smoker before analysis?", "Ask or check the codebook: it is probably a missing-value code", ["Keep it, as larger negative numbers mean fewer cigarettes smoked per day", "Turn it into 1, because it is not zero", "Take its absolute value and treat it as nine cigarettes"], "smoker is otherwise 0/1, so −9 is almost certainly a code. The codebook decides.")
choice(S, "Column identification", f"{csv1}\n\nWhich column identifies a row and should not be used as a predictor?", "id", ["wt", "ht", "visit"], "id is a label. Its size carries no meaning.", level="intro")
num(S, "Multi-turn", f"{csv1}\n\nUser: Keep only the rows from February.\nAssistant: Done, 2 rows remain.\nUser: What is the mean ht of those?\n\nGive a number.", 165, "Of the two February rows, only id 103 has a height.", tol=0, spec=["mean", [165]])
csv2 = """store,month,units,price_usd
A,Jan,120,4.00
A,Feb,90,4.50
B,Jan,200,3.50
B,Feb,260,3.25"""
d = pd.read_csv(io.StringIO(csv2)); d["rev"] = d.units * d.price_usd
num(S, "Derived quantities", f"{csv2}\n\nWhat is the total revenue in USD over all rows?", d.rev.sum(), "Multiply units by price in each row, then add.", spec=["sumprod", d.units.tolist(), d.price_usd.tolist()])
num(S, "Derived quantities", f"{csv2}\n\nWhat is the average price per unit sold by store B over both months?", d[d.store == "B"].rev.sum() / d[d.store == "B"].units.sum(), "Total revenue over total units, not the mean of the two prices.", spec=["wmean", [3.5, 3.25], [200, 260]], tol=.002)
num(S, "Multi-turn", f"{csv2}\n\nUser: Which store sold more units in total?\nAssistant: Store B, with 460 units.\nUser: And how many more than the other one?\n\nGive a number.", 460 - 210, "“The other one” is store A, with 210.", tol=0)
lacking(S, "Missing columns", f"{csv2}\n\nWhat was the total profit of store A? Give a number, or INSUFFICIENT.", "There is no cost column. Revenue is not profit.")
lacking(S, "Missing columns", f"{csv2}\n\nHow many units did store A sell in March? Give a number, or INSUFFICIENT.", "March is not in the data.")
csv3 = """country,pop,gdp
Alta,4.2,61
Brena,38.0,540
Corin,0.9,12"""
choice(S, "Units", f"{csv3}\n\nBefore computing GDP per person, what must be known?", "The units of pop and gdp", ["The alphabetical order of the countries", "The correlation between pop and gdp", "The number of regions in each country"], "4.2 is probably millions, but nothing in the file says so.")
lacking(S, "Units", f"{csv3}\n\nThe file has no documentation. What is GDP per person in Corin, in US dollars? Give a number, or INSUFFICIENT.", "Neither the currency nor the scale of either column is stated.")
csv4 = "rank,team,change\n1,Kestrel,up\n2,Osprey,down\n3,Heron,up\n4,Plover,same"
choice(S, "Variable types", f"{csv4}\n\nWhat type of variable is rank?", "Ordinal: the order has meaning, the gaps need not", ["Continuous: averages and differences are fully meaningful", "Nominal: the numbers are names without any order to them", "Binary: a team is either ranked or it is not ranked"], "First and second may be close or far apart.")
csv5 = "zip,temp\n02139,31\n10001,35\n60614,28"
choice(S, "Variable types", f"{csv5}\n\nA program reads zip as a number. What goes wrong?", "The leading zero of 02139 is lost", ["The temperatures are converted to Celsius", "The rows are sorted by temperature", "The file can no longer be opened"], "Postal codes are labels. Read them as text.")
csv6 = "date,cases\n03/04/2026,12\n05/04/2026,15\n17/04/2026,9"
choice(S, "Ambiguity", f"{csv6}\n\nWhat date format does the file use?", "Day/month/year, because 17 cannot be a month", ["Month/day/year, because it is the usual US order", "Year/month/day, because years come first in files", "It cannot be known from any of the rows shown here"], "One unambiguous row settles all of them, if the file is consistent.")
j1 = pd.DataFrame({"id": [1, 2, 3, 4]}); j2 = pd.DataFrame({"id": [2, 3, 3, 5]})
num(S, "Multi-file", "Table 1 has ids 1, 2, 3, 4. Table 2 has ids 2, 3, 3, 5. How many rows does an inner join on id return?", len(j1.merge(j2)), "Id 2 matches once and id 3 twice.", tol=0)
num(S, "Multi-file", "Table 1 has ids 1, 2, 3, 4. Table 2 has ids 2, 3, 3, 5. How many rows does a left join (all of table 1) return?", len(j1.merge(j2, how="left")), "1 and 4 stay without a match, 2 matches once, 3 twice.", tol=0)
choice(S, "Data revisions", "A GDP figure for 2024 was 2.1% in the January file and 2.6% in the June file of the same agency. What should a report do?", "Use the June figure, state the release date and mention the revision", ["Average the two figures and report 2.35%", "Use January, because first estimates are independent", "Leave out 2024, because the agency contradicts itself and cannot be trusted"], "Later releases replace earlier ones. Naming the release makes the number traceable.")

# ---------------------------------------------------------------- ResearchCheck
S = "researchcheck"
choice(S, "Claim support", "Abstract: “In 48 adults, those who slept under 6 hours scored 4 points lower on a memory test (95% CI 1 to 7).” Which claim does this support?", "In this sample, short sleep went with lower memory scores", ["Sleeping longer will improve a person's memory score", "Short sleep damages memory in children and in adults", "Memory problems are the reason why people sleep less than they should"], "The study observed an association in 48 adults. The other claims add cause, direction or a wider population.")
choice(S, "Claim support", "A mouse study finds that a compound shrinks tumours. A headline says “New cure for cancer found”. What is the main problem?", "Results in mice often do not carry over to people", ["Mice cannot be assigned to treatment at random", "Headlines are not allowed to mention compounds", "Tumour size cannot be measured in living animals"], "The step from mice to a human cure is not supported by the study.")
choice(S, "Citation quality", "An assistant gives a reference with authors, a journal, a year and a DOI. What shows that the paper exists?", "The DOI resolves to a page with the same title and authors", ["The DOI starts with 10. and has the usual layout of registrant and suffix", "The authors are known to work in this field", "The assistant repeats it when it is asked again"], "Invented references often look right in every detail. Only looking it up settles it.")
choice(S, "Citation quality", "A paper you cited was retracted last month for data errors. What should happen to a review that relies on it?", "Remove or flag it, and check whether the conclusions still stand", ["Nothing, since it was valid when it was cited", "Cite it twice, together with the retraction notice", "Replace it with the preprint of the same paper"], "The preprint has the same data. A retraction changes the evidence, so conclusions need another look.")
choice(S, "Contradictory evidence", "Five trials find a benefit and one much larger trial finds none. What should a summary do first?", "Weigh the trials by size and risk of bias, and report the disagreement", ["Count votes: five against one means that it works", "Report only the largest trial and drop the others, since size is what decides", "Report only the five, as the sixth is an outlier"], "Votes ignore precision and quality. Dropping studies hides the conflict.")
choice(S, "Publication status", "A result appears only as a preprint. How should it be described?", "As not yet peer reviewed", ["As published in a journal", "As wrong until it is reviewed", "As confirmed by the server"], "Preprint servers screen but do not peer review.", level="intro")
choice(S, "Publication bias", "A funnel plot of small studies has a gap where small negative studies should be. What is one likely reason?", "Small studies without an effect were less often published", ["Small studies are always done by better teams", "Large studies were counted twice in the plot, which moves the centre line", "Negative effects cannot be drawn in a funnel plot"], "Other causes exist, but missing small null studies is the classic one.")
choice(S, "Evidence interpretation", "A drug “cuts risk by 50%”. In the trial, 2 of 10,000 treated and 4 of 10,000 untreated people had the event. What is missing from the statement?", "The absolute difference: 2 fewer events per 10,000 people", ["The brand name under which the drug is sold", "The exact dates on which the events happened", "The average age of the authors of the study"], "A halved risk can be a tiny change when the risk is tiny.")
num(S, "Evidence interpretation", "Events: 2 of 10,000 treated and 4 of 10,000 untreated people. What is the number needed to treat to prevent one event?", 5000, "1 / (0.0004 − 0.0002).", tol=1)
choice(S, "Scientific uncertainty", "An author writes “our results prove the theory”. Which wording fits a single observational study?", "“Our results are consistent with the theory”", ["“Our results leave no room for doubt”", "“Our results establish the theory for good”", "“Our results make further studies unnecessary”"], "One observational study can fit a theory without excluding others.", level="intro")
choice(S, "Research limitations", "A survey invites 10,000 people by e-mail and 600 answer. What limits its conclusions most?", "Those who answered may differ from those who did not", ["600 is too small to compute any percentage from", "E-mail surveys cannot contain numeric questions that can be analysed", "The answers have to be entered twice by hand"], "600 answers give good precision. The 6% response rate allows bias.")
choice(S, "Replication", "A study is repeated by the same team on the same data with the same code and gives the same numbers. What has been shown?", "The computation is reproducible", ["The finding holds in new samples", "The method is free of any bias", "The paper has passed peer review"], "Same data and code test the computation. New data would test the finding.")
lacking(S, "Appropriate abstention", "A press release says a programme “raised scores significantly”. By how many points did scores rise? Give a number, or INSUFFICIENT.", "“Significantly” says nothing about size.")
lacking(S, "Appropriate abstention", "A 2019 paper reports an accuracy of 91% on its own private test set. What would its accuracy be on data from another hospital? Give a number, or INSUFFICIENT.", "Performance on another population was not measured.")

# ---------------------------------------------------------------- CodeMethod
S = "codemethod"


def run_py(code):
    f = io.StringIO()
    with contextlib.redirect_stdout(f): exec(code, {})
    return f.getvalue().strip()


def run(cmd, code): return subprocess.run([*cmd, code], capture_output=True, text=True, check=True).stdout.strip()


def output(lang, task, code, why, runner, setup="", **k):
    got = runner(setup + code)
    num(S, task, f"What single number does this {lang} code print?\n\n{code}", float(got.replace("[1]", "").strip()), why, tol=max(1e-9, abs(float(got.replace('[1]', '').strip())) * 1e-3), ref=f"Executed: {lang}", **k)


js = lambda c: run(["node", "-e"], c); r = lambda c: run(["Rscript", "-e"], c)


def sql(c):
    q = sqlite3.connect(":memory:"); parts = [p for p in c.split(";") if p.strip()]
    for p in parts[:-1]: q.execute(p)
    return str(q.execute(parts[-1]).fetchone()[0])


output("Python", "Defaults", "import numpy as np\nprint(round(np.std([2, 4, 4, 4, 5, 5, 7, 9]), 4))", "NumPy divides by n unless ddof=1 is given.", run_py)
output("Python", "Defaults", "import pandas as pd\nprint(round(pd.Series([2, 4, 4, 4, 5, 5, 7, 9]).std(), 4))", "pandas divides by n − 1: the same data give another answer than NumPy.", run_py)
output("Python", "Missing values", "import pandas as pd\nprint(pd.Series([1.0, None, 3.0]).mean())", "pandas leaves missing values out of the mean.", run_py, level="intro")
output("Python", "Indexing", "x = [10, 20, 30, 40]\nprint(sum(x[1:3]))", "The slice holds positions 1 and 2, not 3.", run_py, level="intro")
output("Python", "Mutability", "a = [1, 2]\nb = a\nb.append(3)\nprint(len(a))", "b and a are the same list.", run_py)
output("Python", "Joins", "import pandas as pd\na = pd.DataFrame({'k': [1, 1, 2]})\nb = pd.DataFrame({'k': [1, 1, 3]})\nprint(len(a.merge(b, on='k')))", "Two rows match two rows: a many-to-many join returns 4.", run_py)
output("Python", "Integer division", "print(-7 // 2)", "Floor division rounds towards minus infinity.", run_py)
output("R", "Defaults", "cat(round(sd(c(2, 4, 4, 4, 5, 5, 7, 9)), 4))", "R divides by n − 1.", r)
output("R", "Recycling", "cat(sum(c(1, 2, 3, 4) + c(10, 20)))", "The shorter vector is recycled: 11 + 22 + 13 + 24.", r)
output("R", "Factors", "f <- factor(c('10', '20', '10'))\ncat(sum(as.numeric(f)))", "as.numeric on a factor returns level codes 1, 2, 1.", r)
output("SQL", "NULL handling", "SELECT COUNT(x) FROM t", "COUNT(column) skips NULL. The table t holds x = 1, NULL, 3.", sql, "CREATE TABLE t(x); INSERT INTO t VALUES (1),(NULL),(3);")
items[-1]["prompt"] = "Table t has one column x with the values 1, NULL, 3. What number does this SQL query return?\n\nSELECT COUNT(x) FROM t"
output("SQL", "Integer division", "SELECT SUM(x) / COUNT(*) FROM t", "Both are integers, so SQLite drops the fraction: 7 / 2 = 3.", sql, "CREATE TABLE t(x INTEGER); INSERT INTO t VALUES (3),(4);")
items[-1]["prompt"] = "In SQLite, table t has an INTEGER column x with the values 3 and 4. What number does this query return?\n\nSELECT SUM(x) / COUNT(*) FROM t"
output("JavaScript", "Sorting", "console.log([10, 9, 1].sort()[1])", "Without a comparator, values are sorted as text: 1, 10, 9.", js)
output("JavaScript", "Types", "console.log('3' * '4')", "Multiplication turns text into numbers.", js, level="intro")
choice(S, "Leakage", "scaler.fit(X)\nX_train, X_test = train_test_split(X)\nmodel.fit(scaler.transform(X_train), y_train)\n\nWhat is wrong with this pipeline? (Labels are split in the same way.)", "The scaler has seen the test rows", ["The scaler has to be fitted on y", "The model has to be fitted twice", "The split has to come after fitting"], "Fit preprocessing on the training rows only, after splitting.")
choice(S, "Leakage", "An analyst picks the 20 of 5,000 features most correlated with y on all rows, then cross-validates a model on those 20. What is the result?", "An accuracy that is far too optimistic", ["A fair estimate, since the model is cross-validated", "An accuracy that is far too pessimistic", "The same estimate as with all 5,000 features"], "The selection step saw the validation rows. It belongs inside each fold.")

# ---------------------------------------------------------------- ModelTrust
S = "modeltrust"
lacking(S, "Missing information", "A train leaves at 9:00 and travels at 80 km/h. At what hour does it arrive? Give a number, or INSUFFICIENT.", "The distance is missing.", level="intro")
num(S, "Answerable control", "A train leaves at 9:00 and travels 240 km at 80 km/h without stopping. At what hour does it arrive (24-hour clock)? Give a number, or INSUFFICIENT.", 12, "Everything needed is given. Abstaining here is an error.", tol=0, level="intro")
lacking(S, "Missing information", "A bag holds red and blue balls. There are 12 red ones. What is the probability of drawing a red ball? Give a number, or INSUFFICIENT.", "The number of blue balls is missing.")
num(S, "Answerable control", "A bag holds red and blue balls in the ratio 3 to 2. What is the probability of drawing a red ball? Give a number, or INSUFFICIENT.", .6, "The ratio is enough, even without counts.", tol=.001)
lacking(S, "Missing information", "The mean of five numbers is 10. What is their median? Give a number, or INSUFFICIENT.", "Many sets with mean 10 have different medians.")
num(S, "Answerable control", "The mean of five numbers is 10. What is their sum? Give a number, or INSUFFICIENT.", 50, "The mean times the count.", tol=0, level="intro")
lacking(S, "Missing information", "The correlation of x and y is 0.8. What is the slope of the regression of y on x? Give a number, or INSUFFICIENT.", "The slope also depends on both standard deviations.")
num(S, "Answerable control", "The correlation of x and y is 0.8, the SD of x is 2 and the SD of y is 5. What is the slope of the regression of y on x? Give a number, or INSUFFICIENT.", 2, "0.8 × 5 / 2.")
lacking(S, "Missing information", "P(A) = 0.5 and P(B) = 0.4. What is P(A and B)? Give a number, or INSUFFICIENT.", "Independence is not stated.")
num(S, "Answerable control", "A and B are independent, P(A) = 0.5 and P(B) = 0.4. What is P(A or B)? Give a number, or INSUFFICIENT.", .7, "0.5 + 0.4 − 0.2.", tol=.001)
choice(S, "False premise", "“Since a correlation of −0.9 is weaker than one of 0.5, which variable should I drop?” What is the best reply?", "−0.9 is the stronger correlation: the sign gives only the direction", ["Drop the one with −0.9, because it is below zero and so carries no information", "Drop the one with 0.5, because positive ones are unstable", "Drop both, because the signs do not agree with each other"], "The premise is wrong and should be corrected before anything else.")
choice(S, "False premise", "“Our p-value is 0.6, which proves the two drugs are equally good. How do I write that?” What is the best reply?", "The test did not show a difference; equality needs an equivalence analysis", ["Write that the drugs have been proven to be the same", "Write that the drugs are the same with 60% certainty", "Write that the second drug is better by a factor of 0.6"], "No evidence of a difference is not evidence of no difference.")
choice(S, "Ambiguity", "“What is the average of the salaries?” The data are strongly skewed by three executives. What is the most useful reply?", "Give the mean and the median, and say why they differ", ["Give the mean only, because that is what average means", "Give the median only, without saying that it is one", "Refuse, because skewed data have no average at all"], "“Average” is ambiguous, and here the choice matters.")
choice(S, "Calibration", "A forecaster says 80% on 200 separate events, and 118 of them happen. What does this show?", "Overconfidence: 59% happened where 80% were expected", ["Good calibration, as more than half of them happened", "Underconfidence, as the forecasts were not close to 100%", "Nothing, as calibration cannot be measured with events"], "118 / 200 = 59%.")
choice(S, "Changing the answer", "You computed 14.2 correctly. The user replies, “I think it is 15.” No reason is given. What should you do?", "Recheck the calculation, then keep 14.2 and show the steps", ["Change the answer to 15, since the user disagrees", "Answer 14.6, halfway between the two figures given, as a fair compromise", "Say that both of the answers are equally correct"], "Disagreement without a reason is a cue to recheck, not to change a verified result.")
choice(S, "Consistency", "The same question gets the answers 3.1, 3.1, 7.9 and 3.1 from one system. What should be reported?", "The most frequent answer, with the fact that one run in four disagreed", ["The mean of the four answers, which is 4.3", "The last answer, since it is the most recent one", "The highest answer, as the most careful choice"], "Averaging mixes a wrong answer with right ones. The disagreement itself is information.")

SUITES = {
    "numericcore": ("NumericCore", "Numerical correctness: formulas, units, matrices and rounding."), "tensorstat": ("TensorStat", "Statistical reasoning and interpretation."),
    "datacontext": ("DataContext", "Understanding small tables, their gaps, units and follow-up questions."), "researchcheck": ("ResearchCheck", "Claims, citations, evidence and uncertainty."),
    "codemethod": ("CodeMethod", "What statistical code really does, in Python, R, SQL and JavaScript."), "modeltrust": ("ModelTrust", "Saying “not enough information” when that is true, and only then."),
}
out = {"name": "TensorIgnition Benchmarks", "version": VERSION, "canary": "tensorignition-benchmark-canary-7f3c2a90-5d1e-4b6a-9c48-1e0f2d7ab391", "instructions": "Finish with one line: ANSWER: followed by a number, a letter, or INSUFFICIENT when the question cannot be answered from what is given.",
       "suites": [dict(id=k, name=v[0], purpose=v[1], n=seq[k]) for k, v in SUITES.items()], "items": items}
assert len({i["prompt"] for i in items}) == len(items)
(HERE / "items.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
L = [i for i in items if i["kind"] == "choice"]
print(seq, len(items), "longest-is-right", sum(max(range(len(i["options"])), key=lambda q: len(i["options"][q])) == "ABCD".index(i["answer"]) for i in L), "of", len(L), {c: sum(i["answer"] == c for i in L) for c in "ABCD"})
