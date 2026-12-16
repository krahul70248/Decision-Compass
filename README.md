# Decision Compass

**How much would your priorities have to change before you picked a different option?** Decision Compass lets you compare alternatives, see what drives each score and stress-test a choice before acting on it.

[Open the workspace](https://decision-compass.krahul70248.workers.dev/) · [Scoring model](public/model.js) · [Regression tests](scripts/test.mjs)

[![Workspace decision map showing the connections behind the leading choice](docs/screenshots/map.jpg)](docs/screenshots/map.jpg)

## A decision you can reproduce

Load **Choose a workspace**, open **Compare**, then adjust Comfort in **Stress test**. Higher scores mean a better fit. For affordability, a higher score means more affordable.

| Workspace | Affordability | Convenience | Comfort | Default total | Comfort at 75% |
| --- | ---: | ---: | ---: | ---: | ---: |
| Home office | 9 | 10 | 6 | **8.60** | 6.87 |
| Coworking space | 6 | 7 | 9 | 7.10 | 8.37 |
| Private office | 3 | 6 | 10 | 5.80 | **8.60** |

The default weights are 40%, 35% and 25%. Home office earns `9 × 0.40 + 10 × 0.35 + 6 × 0.25 = 8.60`. Raising Comfort to 75% leaves 25% for the other two criteria in their original 40:35 ratio. The winner changes even though every input score stays the same.

[![Editable matrix and weighted contributions for the three workspaces](docs/screenshots/scores.jpg)](docs/screenshots/scores.jpg)

Both screenshots use the built-in sample in the local app. The [model](public/model.js) clamps scores to 0–10 and normalizes weights. All-zero weights give each criterion equal influence.

## Architecture

```mermaid
flowchart TD
  UI["Editable comparison"] --> M["Weighted scoring"]
  M --> V["Ranked table and breakdown"]
  M --> N["Interactive network"]
  UI --> L["Browser storage and CSV"]
  M --> R["Calculated report"]
  R -. optional .-> Q["Local Qwen model"]
  R -. consent .-> W["Worker advice endpoint"]
  W --> P["OpenAI Responses API"]
```

[App state](public/app.js) connects the editor to the [network](public/network.js) and [report](public/advisor.js). Saved comparisons use the browser key `decision-compass-v1`. Export CSV before switching domains. A new origin has separate browser storage.

### Optional explanations

- The score calculation runs without a provider or account. [Local inference](public/free-model.js) requires a compatible device and model download.
- With consent, POST `/api/advice` sends JSON fields `key`, `question` and `comparison` to the same-origin [Worker](worker/handler.mjs). The Worker receives the supplied key and calls OpenAI. Provider charges may apply.
- Treat generated advice as commentary. Check the matrix before accepting a recommendation. Keep credentials and private comparisons out of commits and issue reports.

## Build and verify

Node.js 20+ is sufficient for the deterministic checks. These commands passed on Node.js 24 without installing packages.

```sh
node scripts/build.mjs
node scripts/test.mjs
node scripts/advisor-regression.mjs
node --test scripts/advisor-provider-regression.mjs scripts/transport-regression.mjs
node scripts/saved-state-regression.mjs
```

For a local scoring demo with Python 3, open [localhost](http://127.0.0.1:8802/) after running

```sh
python -m http.server 8802 --bind 127.0.0.1 --directory public
```

The static server covers the editor and map. The advice endpoint requires the Worker. [Wrangler](wrangler.jsonc) uses the build that bundles the assets and handler into `dist/server/index.js`. The regression run did not call a paid model.

## Contributing

Include a small comparison with expected totals and the weights that reproduce the issue. For persistence bugs, include the steps before and after reloading. Add a regression test for the affected path.

## Project history

[Previous README in full](https://github.com/krahul70248/Decision-Compass/blob/e0991945acaea69df174c454c0067b43b6b4f0f9/README.md) · [All revisions](https://github.com/krahul70248/Decision-Compass/commits/main/README.md) · [Rahul Kumar](https://github.com/krahul70248)
