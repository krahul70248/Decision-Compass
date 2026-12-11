# Decision Compass

An interactive, privacy-first decision workspace by Rahul Kumar, founder and creator.

**[Live application](https://decision-compass.krahul70248.workers.dev)**

Compare alternatives using weighted criteria and editable scores, explore an interactive 3D-style network, inspect score breakdowns and change priorities to see sensitivity. Export CSV and keep your comparison in the browser.

## Quick start

Node.js 20 or later; deterministic build and tests require no packages.

```sh
node scripts/build.mjs
node scripts/test.mjs
node scripts/advisor-regression.mjs
```

The build produces a Sites Worker at `dist/server/index.js`. The hosting manifest is a placeholder for your own deployment target. The live site is maintained separately.

## AI and privacy

The calculated report works without an account. Optional browser-local AI needs a compatible device and downloads model weights. Optional OpenAI API access requires explicit consent and a user-provided credential; charges may apply. Never commit API keys. The deterministic score is authoritative; AI explanations can be incorrect.

Real inference checks (two comparisons, changed leader):

```sh
npm install --no-save --no-package-lock @huggingface/transformers@4.3.2
node scripts/real-inference.mjs
```

## Architecture

- `public/`: interactive UI, mathematical model, network rendering, AI worker
- `worker/`: server handler for optional AI requests
- `scripts/`: reproducible build, scoring/API and snapshot regression tests

Report a reproducible issue with browser/device, steps, expected and observed behavior; use synthetic decision data, never private records or credentials. Contributions should include focused regression tests.

Source migrated from the [original decision-compass branch](https://github.com/krahul70248/krahul70248/tree/decision-compass). Prior CI verified actual Qwen inference; new repository CI repeats those checks.

## Independent HTTPS deployment

`wrangler.jsonc` builds the existing Worker using `node scripts/build.mjs` and deploys through GitHub-linked Cloudflare Workers Builds. The public homepage, sample ranking and map controls were smoke-tested on the independent origin. The [original Sites deployment](https://decision-compass-9wa83w.rahul-kumar-5568.chatgpt.site) remains available; browser-local decision data is origin-specific. Optional browser-local inference and consent-based provider API behavior are not guaranteed by a hosting smoke test.
