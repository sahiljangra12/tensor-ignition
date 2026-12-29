# Known limits

**Not built**
- Any language model, local or remote. The provider interface has no implementation behind it.
- Excel and Parquet files. WebGPU, WebAssembly and DuckDB are not used, since nothing here needs them yet.
- 850 benchmark questions. There are 130, with 2 multi-turn ones.
- An R, SQL or Python package. The engine is TypeScript. Python and R code serves as a reference.
- Drag-and-drop workflow canvas. Steps are a list with *Up*, *Down* and *Remove*.

**Built, with limits**
- 52 benchmark answers rest on judgement and have not been reviewed by a person with statistical training other than their author.
- The digit model was trained on 13 writers who also appear in its test set. Expect lower accuracy on your handwriting.
- The question box understands fixed patterns in English. The answer check misses more errors than it finds.
- Study 003 describes one cloud machine.
- Accessibility was checked with axe-core, keyboard tests and Lighthouse. No person using a screen reader has tried the site.
- Tested in Chromium in full. Firefox and an iPhone-sized WebKit run the core journeys in the deployment job. No physical phone was used.

**Known behaviour**
- Large k-means and forest runs take seconds. The workbench can be stopped, the workflow page cannot.
- A page reload clears your data, by design.
- The site address follows the owner's account settings: GitHub sends visitors on to `sahillab.com/tensor-ignition/`.
