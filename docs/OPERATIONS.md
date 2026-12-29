# Operations and costs

| Job | When | What |
|---|---|---|
| `deploy.yml` | Every change to `main`, every pull request | Tests, build, browser tests, publishing (only `main`), check of the live site |
| `maintenance.yml`, live | Every day, 10:23 UTC | All pages answer, product links work |
| `maintenance.yml`, science | Sundays, 10:41 UTC | New references from Python and R, all tests, studies repeated, benchmark rebuilt |
| `maintenance.yml`, papers | Sundays, 10:41 UTC | References against Crossref and arXiv, list of new papers for a person to read |

Machine times are UTC. The institution's zone is America/New_York: 05:23 there in winter, 06:23 in summer. GitHub may start jobs late, and it pauses schedules after 60 days without a change to the repository.

**Safety.** Jobs may only read, except publishing to Pages. No job commits, posts, sends or spends. `scripts/guard.sh` stops a job in any other repository or when a CNAME file appears. There are no secrets in the repository.

**When something fails.** GitHub mails the owner. The published site stays as it was, since publishing needs all tests to pass.

**Going back.** `git revert <commit>` and push. Or *Actions → Test and deploy →* an earlier run *→ Re-run all jobs*.

**Costs.** $0 a month. GitHub Pages and Actions are free for public repositories. No paid service, key or model is used. Possible later costs, none approved: model access for evaluations, a server for cloud models, a domain.
