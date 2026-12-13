---
title: GA4's Generative AI Report Is a Citation Counter
description: GA4's new Generative AI report measures impressions, clicks and CTR for AI Overviews and AI Mode by page, country and device from 18 May 2026. Here is what it counts, the seven things it cannot tell you, and how to wire it into a citation index.
date: 2026-12-13
---

# GA4's Generative AI Report Is a Citation Counter

**On 10 December 2026, Google added a `Generative AI` report to GA4.** It sits under Reports → Search Console, breaks impressions, clicks and CTR down by page, country and device, and reaches back to 18 May 2026. It is the first auditable, first-party number for AI search.

It counts exactly one thing: **a link to your page was visible inside an AI answer, and somebody clicked it.** It does not count being named, being recommended, or being the only source behind an answer. Those still have no first-party instrument.

Three numbers set the scale before the caveats:

- **18 May 2026** — the first day of data. There is no backfill.
- **48 hours** — the delay from Search Console collection to the GA4 report.
- **13.6%** — the median share of a site's Google clicks that came from AI features between September and November 2026, across 143 properties ([Siege Media](https://searchengineland.com/google-ai-clicks-rise-traditional-search-clicks-fall-study-503770), December 2026).

## What the report actually is

| Field | Value |
| --- | --- |
| Location | Reports → Search Console → Generative AI |
| Source | A linked Search Console property. GA4 does not collect these numbers itself. |
| Metrics | Impressions, clicks, CTR — the same definitions as the Search Console report |
| Dimensions | Page, country, device |
| History | From 18 May 2026; up to 16 months for linked Search Console reports |
| Latency | About 48 hours after Search Console collects the data |
| Joins | None. AI figures are shown apart from active users, sessions and key events |

Three conditions must hold before the report appears:

1. **A GA4 web data stream is linked to a Search Console property.** The link is one-to-one: one stream per property, one property per stream, one linked stream per Analytics property. Both sides should cover the same set of pages, or the page tables will not line up with the site.
2. **You hold the Editor role in Analytics and verified ownership in Search Console.**
3. **The Search Console collection is published.** It ships unpublished; until somebody publishes it from the Library, the menu item does not exist.

Nothing about your tagging changes. The figures are copied from Search Console with the same definitions, which is why they will never reconcile with sessions: a click is counted when a person selects a link in Google Search; a session is counted when a page loads and the tag fires. Blocked scripts, consent state, redirects and ad blockers sit between the two numbers, and no amount of configuration closes the gap.

## An impression here means three things at once

Google's definition is narrow on purpose:

1. **A link to your URL was rendered and visible.** An unlinked brand mention counts zero. A favicon counts zero. A link collapsed behind a "show more" control registers only after somebody expands it.
2. **Your page was selected as a grounding source** for a generative answer — not merely indexed, not merely ranking in the ten blue links.
3. **The surface was a generative feature in Google Search**: AI Overviews or AI Mode. Discover has its own report. The Gemini app, Search Labs experiments and every non-Google assistant are out of scope.

So the metric is a link-level citation counter with a click attached. That is more than SEO ever had, and less than GEO needs.

| It proves | It does not prove |
| --- | --- |
| A page was eligible, retrieved and displayed as a source | That the answer mentioned your brand in its text |
| A person chose that link over the answer | That the answer influenced the choice, or that the visit converted |
| Which URL, country, device and day | Which question produced the answer |
| That Google's AI surfaces can send traffic | That AI is displacing your organic clicks |

## Seven things the report cannot tell you

| Limit | What it rules out |
| --- | --- |
| No query dimension | Keyword-level diagnosis. You see that `/writing/x` earned 1,240 impressions; you do not see what was asked. |
| AI Overviews and AI Mode are combined | Attributing a change to the summary card or to the conversational surface. No filter separates them. |
| Google Search only | Anything about ChatGPT, Gemini, Perplexity or Copilot. Those live in the separate `AI Assistant` channel, which explicitly excludes AI Overviews and AI Mode. |
| No join to sessions or key events | "AI conversion rate". It does not exist in this dataset, and no custom channel can manufacture it: AI clicks arrive with the same `google / organic` referrer as ordinary results. |
| Impressions require a visible link, and the chart aggregates by property | Brand exposure that never became a link. Two links from your site in one AI feature also count as one impression on the chart but two in the page table, so chart totals and table totals will not match. |
| Data starts 18 May 2026, with no backfill | Year-over-year. The first honest comparison is May 2027. |
| No Data API or BigQuery field on the GA4 side | Any pipeline that reads from GA4. The Search Console bulk export has no generative AI field either. The Search Analytics API is the only automated path. |

Two of these are structural rather than temporary.

**The query gap is a privacy decision.** Google's argument is that AI queries are long, conversational and often one of a kind, so individual queries cannot be exposed without breaking its anonymity thresholds. The substitute is the query-group card in Search Console Insights: semantically similar searches are clustered into top, trending up and trending down groups, each with impressions and an impression share — displayed in five bands of 20 percentage points, and only for groups above 100 impressions. It is a share of voice, rounded to a bucket.

**The join gap is a product boundary.** Google reports the click without connecting it to what happened next, while the same click enters GA4 as ordinary organic traffic. The result is a clean numerator with no denominator: you can count AI clicks exactly, and you cannot attribute a single conversion to them without session-level inference.

## Three ways to get the arithmetic wrong

### 1. Sessions divided by AI impressions

A worked example: 28 AI clicks, 940 AI impressions, 260 organic sessions to the same pages. The AI CTR is 3%. Somebody will divide 260 by 940 and report 27.7%.

The second number is meaningless. It puts every organic visitor in the numerator and only the people who saw an AI answer in the denominator. The defensible statement is narrower: AI features sent 28 of those 260 visits, about 11%.

### 2. Reading the site-level CTR

Median AI CTR in the Siege sample was 1.07%, against 1.46% for regular results — a within-site ratio of 0.83x. Yet nine of ten page types beat their own regular CTR. The drag comes from homepages, which took 10% of AI impressions and record a regular CTR of 4.18% because brand searchers click straight through. On SaaS homepages the AI rate is 0.06 times the regular rate.

A site-wide AI CTR below your site-wide search CTR therefore says almost nothing. Cut by page type first.

### 3. Adding the two scopes

`overall` is defined as performance **including** generative AI results. Adding `overall` and `generativeAi` double counts every AI click.

Subtract instead — and subtract clicks only. Impressions aggregate at property level: two links from one site inside one AI feature count as a single impression, and Google does not document how the two scopes split that single impression. Click subtraction is defensible. Impression subtraction is an approximation.

## Where this sits in ADO → APO → ATO

| Layer | The question | Index | What this report contributes |
| --- | --- | --- | --- |
| ADO — AI Discovery Optimization | Can an AI find you, fetch you, read you? | AVI | A precondition. A page that cannot be fetched cannot be a source. |
| APO — AI Presence Optimization | Will an AI take you as evidence and cite you? | ACI | **Partial.** It counts linked citations at page level, and nothing else. |
| ATO — AI Transaction Optimization | Can an agent close the deal without a human? | ATI | Nothing. |

Read the middle row carefully. ACI asks whether an answer used you as evidence. This report answers a narrower question: whether an answer displayed a link to you. A page can be the sole basis of an answer, named in the text, and record zero impressions — because no link was rendered.

**The report is a floor for citation, not a measurement of it.** Which is still progress: a floor you can audit beats an estimate you cannot.

Three ratios are worth building on top of it:

- **Citation coverage** = pages with at least one AI impression ÷ indexed pages. Measures how much of the site is eligible, not how much traffic it earns.
- **AI click share** = AI clicks ÷ overall clicks, same property and dates, clicks only. This answers "how much of my Google traffic is now decided inside an answer".
- **Citation gap** = impression share − click share, per query group. A wide gap means the answer is self-sufficient: people read it and leave. That is a content decision, not automatically a title problem.

## Pulling it without the UI

The report has no documented export path through GA4's Data API. The Search Analytics API does:

```bash
TOKEN=$(gcloud auth print-access-token)

curl -s -X POST \
  "https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Aexample.com/searchAnalytics/query" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "startDate": "2026-05-18",
    "endDate": "2026-12-12",
    "type": "web",
    "scope": "generativeAi",
    "dimensions": ["page"],
    "rowLimit": 25000
  }'
```

Five things to know before you wire it in:

- `scope` takes two values. `overall` is the default and includes AI results; `generativeAi` returns AI features only. Existing integrations keep working unchanged.
- `type` must be `web`, `webMultimodal` or `discover`. Generative AI data exists for all three; Search and Discover are separate reports and separate calls.
- **`position` is omitted** when `scope` is `generativeAi`. Do not build a ranking chart from this endpoint.
- A property with no AI impressions in the window returns **no rows**, not zeroes. Treat an empty array as "no data", never as 0.
- `rowLimit` runs from 1 to 25,000, default 1,000, and you get top rows sorted by clicks. For a true property total, drop the dimensions. Quotas are the usual Search Analytics ones: 1,200 queries per minute per site and per user, 40,000 per minute and 30,000,000 per day per project.

## What the first public benchmark says

Siege Media pulled the report for 143 client and partner properties, each with at least 20,000 AI impressions since 18 May 2026, and compared June–August with September–November 29. Every figure is a per-site median.

| Measure | Median site |
| --- | --- |
| AI clicks, period over period | **+1%** |
| Regular search clicks, same period | **−14%** |
| AI share of Google clicks, autumn | **13.6%** |
| Change in that share | +1.9 points; 78% of sites gained |
| AI CTR / regular CTR | 1.07% / 1.46%; within-site median **0.83x** |
| Google clicks, year over year (Aug–Nov) | **−28%**; 21% of sites grew |
| Sites that gained AI clicks while losing regular clicks | 31% |

Page type matters more than the site average:

| Page type | AI CTR ÷ regular CTR, same pages |
| --- | --- |
| Data / research | 1.66x |
| Tool / template | 1.45x |
| Blog / guide | 1.40x |
| Comparison / review | 1.39x |
| Listing / category | 1.39x |
| Navigational | 1.37x |
| Product / service | 1.31x |
| Pricing | 1.15x |
| Homepage | 0.33x |

Blog and comparison pages took 61% of AI impressions while recording the lowest absolute AI CTR of any type: seen most, clicked least.

By industry, the median AI share ran from 19.1% in e-commerce, 18.8% in home services, 16.7% in finance, 14.7% in education, 13.2% in real estate and travel, 10.8% in health and wellness, down to 9.8% in B2B SaaS. AI clicks grew period over period in only two of the seven groups: B2B SaaS at +18% and e-commerce at +15%.

Google's own framing, published the same day the clicks appeared: AI features send billions of clicks to the web every week, and nearly a third of those clicks go to a site the user had not visited from Search in the past year.

Three qualifiers belong in the same breath as those numbers: the sample is the agency's own clients and partners, not a random draw; it gives no country breakdown; and the agency sells GEO services, which its own page discloses.

One apparent contradiction is worth resolving. Google said that among sites with daily AI impressions, **50% see a higher CTR from AI features than from Search overall**. Siege reports a median within-site ratio of 0.83x. Both can be true: Google's population is sites that appear daily, Siege's is a client portfolio, and homepage drag alone is enough to push a site average below 1.0 while most individual pages beat their own baseline.

## What this does not prove

- **It does not prove AI is cannibalising organic traffic.** There is no counterfactual: we cannot know how many clicks those pages would have earned without an AI answer above them. A falling regular-click line beside a flat AI-click line is consistent with several explanations, including demand and seasonality.
- **It does not measure influence.** A zero-click answer can change what somebody buys without ever sending a visit. A citation counter cannot see that, and neither can any referrer-based method.
- **It is not a market estimate.** 143 non-random properties cannot tell you what is happening to the web.

## FAQ

**Does GA4 now show clicks from AI Overviews and AI Mode?**
Yes. The `Generative AI` report, added on 10 December 2026, shows impressions, clicks and CTR by page, country and device, with data from 18 May 2026, drawn from a linked Search Console property.

**Can I separate AI Overviews from AI Mode?**
No. Google reports them together and offers no filter. You can separate Search from Discover, because those are different reports and different API `type` values.

**Can I see the queries?**
No. The closest substitute is the query-group card in Search Console Insights, which clusters similar searches and shows an impression share in 20-point bands for groups above 100 impressions.

**Can I get this into BigQuery?**
Not from GA4: as of 13 December 2026 the report has no documented Data API or BigQuery export, and the Search Console bulk export contains no generative AI field. Pull it from the Search Analytics API and join on page and date yourself.

**Why is the report missing from my account?**
Three usual causes: the rollout has not reached the property yet — it was still partial days after launch; the property has too few AI impressions to qualify; or the site is excluded from generative AI features under Settings → Search generative AI.

## Data notes

- All figures as of **13 December 2026**. The GA4 report was three days old and still rolling out; early absences are expected.
- Google's data-anomalies page recorded a logging error that undercounted generative AI impressions from **9 to 11 November 2026**. Baselines that include those days are low.
- Search Console dates are Pacific Time; GA4 dates use the property time zone. Daily numbers will not align exactly.
- Search Console credits canonical URLs; Analytics records the URL that actually loaded. Redirects and parameters widen the gap.
- This site will publish its own reading of the report once the feature reaches the property, in the same dated, never-retro-edited form as the benchmark reports.

## Sources

- Google Analytics, *Generative AI report* (help centre) and *What's new in Google Analytics*, 10 December 2026.
- Google Search Central, *Generative AI performance data and platform properties in the Search Console API*, 9 December 2026.
- Google, *New Search Console insights for generative AI features*, 1 December 2026.
- Search Engine Journal, [AI Overview & AI Mode clicks now show up in GA4 and the Search Console API](https://www.searchenginejournal.com/google-ai-overview-ai-mode-clicks-ga4-search-console-api/601140/), 11 December 2026.
- Search Engine Land, [Google AI clicks rise 1% as traditional search clicks fall 14%](https://searchengineland.com/google-ai-clicks-rise-traditional-search-clicks-fall-study-503770), 4 December 2026.
- Search Engine Roundtable, [Google added googsrc=ai-uk to UK Google Search AI features](https://www.seroundtable.com/googsrc-ai-uk-42686.html), 7 December 2026.
- Google, [Search Analytics: query](https://developers.google.com/webmaster-tools/v1/searchanalytics/query), reference updated 9 December 2026.
