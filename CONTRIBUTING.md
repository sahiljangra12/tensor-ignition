# Contributing

- A new calculation needs a reference from independent software in `validation/`, with the tolerance set before comparing.
- A new benchmark question goes into `benchmarks/build.py` with a computed answer where possible, and a reason. Run `python3 benchmarks/build.py && npm test`.
- A study needs a protocol in `research/protocols/` before the first run.
- Never publish a number that was not computed, or a reference that was not looked up.
- Run `make all` before a pull request.
