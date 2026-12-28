# Creative Performance Dashboard

A password-protected creative dashboard for one brand's Meta ads, hosted free on GitHub Pages and refreshed about every 4 hours from Triple Whale.

**Tabs:** Overview (daily/weekly/monthly metrics), Attribution (campaign → ad set → ad), Win Rate, Angles, ICP, Formats, NVP Buckets, Breakdowns, Analysis (multi-level pivot), Data Clean Up (merge messy tag values). There's also an in-dashboard ad player and Ads Manager links.

**Numbers:**
- Spend, impressions, clicks, revenue and purchases are Meta-reported, through Triple Whale.
- New-customer and new-visitor figures are Triple Whale pixel numbers for the same ads (Triple Attribution, 7-day).
- All of the shop's Meta ad accounts are included.
- Copies and renamed ads of the same video or image roll up into one creative.

## How it works

```
GitHub Actions (every ~4h)
  scripts/fetch_data.py    Triple Whale SQL API → public/data/latest.json  (ad names parsed by scripts/naming.py)
  scripts/encrypt_data.py  AES-GCM with DASHBOARD_PASSWORD → only ciphertext is published
  app/ (React + Vite)      built and copied next to the data → GitHub Pages
```

The data is never committed. If a refresh fails, the last published data is kept.

## Repo secrets

| Secret | What |
|---|---|
| `TW_API_KEY` | Triple Whale API key for the shop. Create it at app.triplewhale.com → Settings → API Keys with read scopes (Summary Page, Pixel Attribution). |
| `DASHBOARD_PASSWORD` | The password the team types to open the page. |
| `DASHBOARD_CONFIG` | The contents of `config.json`. It's kept out of the repo. |

## config.json

`name`, `shop` (the `.myshopify.com` domain), optional `business_ids` and `labels`, and `naming`:

- `strategists`: how a name starts in the ad name -> how it shows.
- `labels`: display names per field (`angle`, `format`, `editor`...), keyed by the lower-case value in the ad name.
- `relaunched`: ads that already ran before the current ad accounts, so they aren't counted as new launches. Keyed by code + hook, with our sub-angle.

The two ad-name conventions are described at the top of `scripts/naming.py`.

## Local commands

```bash
python3 scripts/fetch_data.py --check          # test key + shop (yesterday's Meta spend per account)
python3 scripts/fetch_data.py --names 60       # top ad names + whether they parse
python3 scripts/fetch_data.py                  # real refresh → public/data/latest.json
```

For local runs, put `TW_API_KEY=...` in `.env` and the config in `config.json`. Both are gitignored.

To preview locally, run:

```bash
cd app && npm install && npm run build && cp -R dist/. ../public/ && python3 -m http.server 8000 -d ../public
```

Then open http://localhost:8000. Local data isn't encrypted, so there's no password prompt.

## Upkeep

- GitHub pauses scheduled workflows after 60 days without a commit. Push any small commit, or re-enable the workflow under Actions.
- If the naming convention changes, update `naming` in `config.json`, then run `gh secret set DASHBOARD_CONFIG < config.json` and re-run the workflow.
