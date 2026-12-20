---
title: "BM25: The Formula That Still Runs Search"
description: "BM25 turns term rarity, term-frequency saturation and document length into one score. Thirty-two years after TREC-3 it is still the default first stage of search and RAG. How the formula works, which parameters matter, and where the engineering wins really are."
date: 2026-12-20
---

# BM25: The Formula That Still Runs Search

**BM25 is a lexical relevance function, not a model you train.** Given a query and a document it adds up one score per query term, and each term's score is three factors multiplied together: how rare the term is across the collection (IDF), how often it occurs in this document (term-frequency saturation), and how long the document is compared with the average (length normalisation). It needs no training, no embeddings and no GPU.

The Okapi team reported it at TREC-3 in 1994 (Robertson, Walker, Jones, Hancock-Beaulieu and Gatford). `BM` stands for Best Match; `25` is the index of that weighting function inside Okapi's internal series, not a version number in the usual sense. In Lucene and Elasticsearch it is still the default similarity for text fields, and in most retrieval-augmented generation (RAG) stacks it is still the first stage that decides which hundred documents a reranker ever sees.

## The formula, read aloud

For a query Q and a document D:

```text
score(D, Q) = Σ over q ∈ Q  IDF(q) · [ tf(q, D) · (k1 + 1) ] / [ tf(q, D) + k1 · ( 1 − b + b · dl / avgdl ) ]
```

| Symbol | Meaning | Lucene default |
| --- | --- | --- |
| `tf` | occurrences of the term in this document | — |
| `dl`, `avgdl` | this document's length, average length in the field | — |
| `k1` | how fast term frequency saturates | 1.2 |
| `b` | how strongly length is normalised; 0 = off, 1 = full | 0.75 |
| `IDF(q)` | term rarity across the whole collection | see below |

Only three things shape a score: **rarity, repetition, length**. Everything else people argue about — synonyms, fields, segmentation, weights — is either a preprocessing decision or a weighted sum of several such scores.

## 1. Term rarity: IDF does most of the work

Lucene's IDF is `ln(1 + (N − n + 0.5) / (n + 0.5))`, where N is the number of documents and n the number of documents containing the term.

| Collection size | A common term (n = 500,000) | A rare term (n = 10) |
| --- | --- | --- |
| N = 1,000,000 | 0.69 | 11.46 |
| N = 10,000 | — (n = 5,000 gives 0.69) | 6.86 |

Two things fall out of the table. A word that appears in half of a collection still gets `ln 2 ≈ 0.69` in Lucene — the `1 +` keeps it positive instead of driving it negative — so a common word is a small constant offset, not noise. And a rare term carries the weight of about sixteen common ones before frequency even enters.

## 2. Term frequency saturates, it does not starve

With k1 = 1.2 and a document of average length, the factor `tf · (k1 + 1) / (tf + k1)` behaves like this:

| tf | factor | share of the ceiling |
| --- | --- | --- |
| 1 | 1.00 | 45% |
| 3 | 1.57 | 71% |
| 10 | 1.96 | 89% |
| 100 | 2.17 | 99% |
| limit | 2.20 | 100% |

Going from 1 to 10 occurrences roughly doubles the score; going from 10 to 100 adds only about 10%. The ceiling is `k1 + 1 = 2.2`, which is why a keyword repeated a thousand times cannot beat a document that matches three distinct rare query terms. That ceiling is also the single most important fact for speed — see below.

## 3. Length normalisation is the real tuning surface

With b = 0.75, a document of ordinary length matching once scores `1.00`; a document a quarter of the average length and matching once scores `2.2 / (1 + 1.2 × (0.25 + 0.75 × 0.25)) = 1.44`, and one five times the average scores `0.38`. The knob pulls hard, and its main effect is not on long documents but on **passage-level vs document-level indexing**: a 200-word chunk and a 5,000-word page with the same one occurrence do not score the same, by design.

## Tuning k1 and b is usually wasted effort

Trotman, Puurula and Burgess (ADCS 2014) tested BM25 variants and parameter values on 14 TREC collections, plus ranked lists submitted to TREC. Kamphuis, de Vries, Boytsov and Lin (ECIR 2020) then re-ran the comparison against tuned neural models. Both point the same way: once a variant fixes an obvious defect, the gaps between variants are within noise of each other, and the gain from tuning k1 and b is small next to changing the tokenizer, adding a field, or adding synonyms. If you only have one afternoon, spend it on segmentation and field weights, not on a grid search over (k1, b).

## Why it is fast: every term has a ceiling

Because a term's contribution can never exceed `IDF(q) · (k1 + 1)`, the BM25 score of a partial candidate can be bounded and used to skip documents that cannot win. That is WAND, and with block-max indexes (Block-Max WAND) the bound tightens per block of postings. Lucene 8.0 shipped Block-Max WAND for term queries in March 2019; Grand, Muir, Ferenczi and Lin (ECIR 2020) measured 3–7× faster term queries and up to 15× on disjunctive queries compared with the previous implementation. These are the authors' own measurements on their benchmark; the direction has held up.

In Python, the reference implementations (`rank_bm25`, and earlier sparse libraries) are pure loops over NumPy arrays. BM25S (arXiv:2407.03618) precomputes the term-document score matrix and runs sparse top-k on top of it; the authors report up to 500× over `rank_bm25` on BEIR, and more than 100× on 10 of 14 datasets. Again: self-reported, and the baseline is a notoriously naive implementation — but the lesson stands: for BM25, the algorithm is not the bottleneck, the data layout is.

## Variants worth knowing, in one paragraph each

- **BM25F** (Robertson, Zaragoza and Taylor, CIKM 2004) handles fields by computing a weighted, saturated pseudo-frequency `tf'` across fields and only then applying the formula. This is why the naive alternative — running BM25 on the title and on the body separately and adding the scores — is not BM25F: it saturates twice.
- **BM25+** (Lv and Zhai, CIKM 2011) adds a constant δ (typically 1) to the per-term factor so that long documents matching once are not crushed to almost zero.
- **BM25L** (Lv and Zhai, SIGIR 2011) shifts the frequency by a constant δ (typically 0.5) lower in the numerator, with similar intent.
- **Lucene's IDF shift**: Lucene uses `ln(1 + …)` rather than `ln(…)`, which keeps IDF positive when a term appears in more than half of the documents. Elasticsearch's `similarity` and `explain` expose the resulting factors directly.

## Where it sits in RAG

The BEIR benchmark (Thakur et al., NeurIPS 2021) evaluated nine retrieval models on 18 zero-shot datasets. BM25 was not the best model on any of them, and it was still the most stable baseline: no neural model beat it by a margin that survived across datasets. On MS MARCO, where models are trained on the same distribution, BM25 trails the best dense and reranked systems by 7–18 points; outside the training domain that gap shrinks and often reverses. This is why production systems still run BM25 alongside a dense retriever.

The fusion matters as much as the components:

| Fusion | How | When it tends to win |
| --- | --- | --- |
| Reciprocal Rank Fusion | `Σ 1 / (k + rank)`, k = 60 typical | when stages are scored on different scales and you can tune nothing |
| Convex combination | `α · score_BM25 + (1 − α) · score_dense`, after normalisation | when you have click data or a dev set to fit α; Bruch et al. (TOIS 2023) found it is usually the stronger route |

## Chinese text: segmentation is the ranking

BM25 itself is language-agnostic, but `tf` and `dl` are counted over terms, so the analyzer decides what a term is. In Elasticsearch with the IK plugin:

```text
PUT /kb
{
  "settings": { "analysis": { "analyzer": { "ik_idx": { "type": "custom", "tokenizer": "ik_max_word" }, "ik_qry": { "type": "custom", "tokenizer": "ik_smart" } } } },
  "mappings": { "properties": {
    "title": { "type": "text", "analyzer": "ik_idx", "search_analyzer": "ik_qry" },
    "sku":   { "type": "keyword" }
  } }
}

GET /kb/_search
{
  "query": { "match": { "title": { "query": "路由器 组网", "explain": true } } }
}
```

`ik_max_word` on the index side and `ik_smart` on the query side is the common pair: finer terms in the index mean higher recall, coarser query terms mean better IDF behaviour on the query side. Add domain words through the custom dictionary, and remember that changing the dictionary requires reindexing — the terms already stored do not change by themselves.

## Five things that silently break it

1. **Scores are not comparable across queries.** `_score` 12 for one query and 4 for the next says nothing about absolute relevance. Thresholds must be per-query or relative to the top hit.
2. **Shard-local IDF.** In Elasticsearch, IDF is computed per shard. A term rare in one shard and common in another gets different weights unless you use `dfs_query_then_fetch` on small collections or accept the approximation on large ones.
3. **`multi_match` with `best_fields` vs `most_fields`.** `best_fields` takes the best field score; `most_fields` sums them, which double-counts and saturates twice. `most_fields` is not BM25F.
4. **Stop words do not help.** Since Lucene's IDF is always positive, removing a frequent word saves index space and latency, but rarely changes the top ten.
5. **Tuning before tokenising.** If your query terms are split wrongly, no value of k1 or b recovers the missing matches.

## Run it, then read the explanation

Build the query above and inspect one hit's `_explanation`: it prints `idf`, `tf`, and the `dl / avgdl` length factor for every query term. That is the whole model in three lines. If a term you expected is not in the explanation, the problem is upstream — tokenizer, synonym list, or field mapping — not BM25.

## The bottom line

BM25 is the default because it is cheap, bounded, explainable and hard to beat without training. In 2026 the reasonable stack is still: BM25 as the first stage, a cross-encoder or LLM reranker over the top 50–100, and a dense retriever fused with BM25 through RRF or a fitted convex weight. Know the three factors and the ceiling, and most "BM25 is broken" incidents turn out to be a missing term in the analyzer.

---

*Sources: Robertson et al., TREC-3 (1994); Robertson, Zaragoza & Taylor, CIKM 2004; Lv & Zhai, CIKM 2011 and SIGIR 2011; Trotman et al., ADCS 2014; Grand et al., ECIR 2020; Kamphuis et al., ECIR 2020; Thakur et al., BEIR, NeurIPS 2021; Bruch et al., TOIS 2023; BM25S, arXiv:2407.03618; Lucene 8.0 release notes (March 2019). Figures marked "authors report" are self-reported benchmark results.*