# Search Console automation

`gsc.mjs` talks to the Google Search Console API. The workflow `.github/workflows/search-console.yml` runs it:

| When | What it does |
|---|---|
| A merge to `main` changes `sitemap.xml` | Resubmits the sitemap and checks the index status of every page |
| Every Monday, 03:17 UTC | The same, plus a 28-day performance report |
| By hand (Actions tab, **Search Console**, **Run workflow**) | Everything above |

The results are saved as a download on the run page, under **Artifacts** (`index-status.md`, `search-report.md`). The log shows only counts. The repository is public, so its logs are too.

## One-time setup

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project (any name, e.g. `simryb-search`).
2. Go to **APIs & Services → Library**, search for **Google Search Console API** and click **Enable**.
3. Go to **IAM & Admin → Service accounts → Create service account** (name e.g. `search-console-bot`). It needs no roles. Open it, then go to **Keys → Add key → Create new key → JSON** to download the key file.
4. In [Search Console](https://search.google.com/search-console), go to **Settings → Users and permissions → Add user**. Enter the service account's e-mail (`…@….iam.gserviceaccount.com`) and choose **Full**, which is needed for sitemap submission.
5. In GitHub, open the repository and go to **Settings → Secrets and variables → Actions → New repository secret**. Name it `GSC_KEY` and paste the whole content of the JSON key file as the value. Then delete the downloaded key file.
6. Run the workflow once by hand from the Actions tab, and open the artifact.

The property (`sc-domain:simryb.com` or `https://simryb.com/`) is found automatically. To force one, add a repository **variable** (not a secret) called `GSC_SITE`.

## Limits

- **Request indexing** has no API. The index-status file lists the pages that still need it, so you can click the button by hand.
- Search data runs 2–3 days behind, so the report ends 3 days before the run date.
- URL Inspection allows about 2,000 checks a day per property, which is far more than this site needs.
