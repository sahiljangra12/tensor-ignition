.PHONY: setup validate reference benchmark reproduce build e2e all
setup:            ## Install pinned packages
	npm ci
	pip install -r requirements.txt
validate:         ## Types, unit and numerical tests, published examples
	npm run check
	npm test
	python3 tests/examples.py
	node examples/quickstart.ts > /dev/null
reference:        ## Recompute reference values with Python and R, then compare the engine with them
	python3 validation/python/reference.py
	Rscript validation/r/reference.R
	npx vitest run tests/reference.test.ts
benchmark:        ## Run the local systems on every benchmark question
	node scripts/benchmark.ts
reproduce:        ## make reproduce EXPERIMENT=TI-2026-001
	node scripts/reproduce.mjs $(EXPERIMENT)
build:
	npm run build
e2e: build
	npx playwright test
all: validate reference build e2e
