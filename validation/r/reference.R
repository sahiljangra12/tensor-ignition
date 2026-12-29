# Independent reference values from base R. Run from the repository root: Rscript validation/r/reference.R
library(jsonlite)
py <- fromJSON("validation/expected/python.json", simplifyVector = FALSE)
fn <- list(normSf = function(z) pnorm(z, lower.tail = FALSE), normQ = qnorm, tSf = function(t, v) pt(t, v, lower.tail = FALSE), tP2 = function(t, v) 2 * pt(-abs(t), v), tPdf = dt, tQ = qt,
  fSf = function(f, a, b) pf(f, a, b, lower.tail = FALSE), chi2Sf = function(x, v) pchisq(x, v, lower.tail = FALSE), chi2Pdf = dchisq, chi2Q = qchisq, binomPmf = dbinom, binomCdf = pbinom,
  poisPmf = dpois, poisCdf = ppois, betai = function(a, b, x) pbeta(x, a, b), betaPdf = dbeta, betaQ = qbeta)
dist <- lapply(py$dist, function(d) list(d[[1]], d[[2]], do.call(fn[[d[[1]]]], d[[2]])))
a <- unlist(py$tests$a); b <- unlist(py$tests$b); g3 <- unlist(py$tests$g3); tab <- do.call(rbind, lapply(py$tests$table, unlist))
w <- t.test(a, b); e <- t.test(a, b, var.equal = TRUE); one <- t.test(a, mu = 23); ct <- chisq.test(tab, correct = FALSE)
an <- summary(aov(v ~ g, data.frame(v = c(a, b, g3), g = factor(rep(1:3, c(length(a), length(b), length(g3)))))))[[1]]; r <- cor.test(a[1:8], b)
tests <- list(welch = c(w$statistic, w$parameter, w$p.value, w$conf.int), pooled = c(e$statistic, e$parameter, e$p.value), one = c(one$statistic, one$p.value), ci = as.numeric(one$conf.int), chi2 = c(ct$statistic, ct$parameter, ct$p.value),
  anova = c(an$`F value`[1], an$`Pr(>F)`[1]), pearson = c(r$estimate, r$p.value), wilson = as.numeric(prop.test(7, 40, correct = FALSE)$conf.int), binom = c(binom.test(57, 100, .5)$p.value, binom.test(3, 25, .3)$p.value), holm = p.adjust(c(.01, .04, .03, .005), "holm"))
rent <- na.omit(read.csv("public/datasets/rent-synthetic.csv")); m <- lm(monthly_rent ~ area_m2 + rooms + building_age + km_to_centre, rent); s <- summary(m)$coefficients
sub <- na.omit(read.csv("public/datasets/subscribers-synthetic.csv")); g <- glm(I(status == "left") ~ months_active + price + visits_last_month + support_tickets, binomial, sub, control = glm.control(epsilon = 1e-14, maxit = 100)); gs <- summary(g)$coefficients
Z <- scale(rent[, c("area_m2", "rooms", "building_age", "km_to_centre")]); nist <- lm(Employed ~ GNP.deflator + GNP + Unemployed + Armed.Forces + Population + Year, longley)
out <- list(version = R.version.string, dist = dist, tests = lapply(tests, as.numeric), ols = list(beta = as.numeric(s[, 1]), se = as.numeric(s[, 2]), t = as.numeric(s[, 3]), p = as.numeric(s[, 4]), r2 = summary(m)$r.squared, cooks = as.numeric(cooks.distance(m)[1:12]), lev = as.numeric(hatvalues(m)[1:12])),
  logit = list(beta = as.numeric(gs[, 1]), se = as.numeric(gs[, 2]), p = as.numeric(gs[, 4]), ll = as.numeric(logLik(g))), pca = list(values = as.numeric(prcomp(Z)$sdev^2)), longley = list(data = unname(as.matrix(longley)), columns = names(longley), beta = as.numeric(coef(nist))))
write(toJSON(out, digits = NA, auto_unbox = TRUE), "validation/expected/r.json"); cat("wrote validation/expected/r.json\n")
