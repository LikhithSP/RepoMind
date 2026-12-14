# RepoMind  - Agentic RAG for Github Repositories

[![RAG Eval CI](https://github.com/LikhithSP/RepoMind/actions/workflows/eval.yml/badge.svg)](https://github.com/LikhithSP/RepoMind/actions/workflows/eval.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Python 3.12](https://img.shields.io/badge/python-3.12-blue.svg)](https://www.python.org/downloads/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110+-009688.svg)](https://fastapi.tiangolo.com)
[![Qdrant](https://img.shields.io/badge/Qdrant-Vector%20DB-dc2626.svg)](https://qdrant.tech)
[![Next.js](https://img.shields.io/badge/Next.js-14-black.svg)](https://nextjs.org)

<div align="center">
  <img src="docs/assets/preview-1.png" alt="RepoMind Landing Page" width="100%" />
  <br />
  <img src="docs/assets/preview-2.png" alt="RepoMind Grounded Codebase Answer with Citations" width="100%" />
</div>

> **RepoMind** is an agentic, production-grade **Codebase Intelligence & RAG System** engineered for deep codebase exploration, architectural discovery, and grounded technical inquiry.

### Key Capabilities at a Glance

* **AST-Aware Repository Ingestion**: Ingests public or private Git repositories by parsing language-specific abstract syntax trees (classes, functions, interfaces), markdown documentation hierarchies, and GitHub issue threads.
* **Hybrid Retrieval (Dense + Sparse)**: Combines dense vector semantics (`BAAI/bge-small-en-v1.5`) via Qdrant with sparse keyword matching (`BM25`), seamlessly fused via **Reciprocal Rank Fusion (RRF)**.
* **Cross-Encoder Precision Re-Ranking**: Filters and scores candidate code chunks using `ms-marco-MiniLM-L-6-v2` for high signal-to-noise code retrieval.
* **Verified Grounded Generation**: Streams answers with interactive citations, exact `[file:line-range]` references, and strict anti-hallucination guardrails.

---

## 1. System Architecture

```
User Query
    │
    ▼
┌─────────────────────────────────────────────────────────────┐
│ 1. Agentic Query Router (classify: code / doc / issue)      │
└──────────────────────────────┬──────────────────────────────┘
                               │
            ┌──────────────────┴──────────────────┐
            ▼                                     ▼
┌───────────────────────┐             ┌───────────────────────┐
│ Dense Vector Search   │             │ BM25 Sparse Search    │
│ (BGE-small-en-v1.5 /  │             │ (Code-aware tokens,   │
│  Qdrant Payload Filter│             │  camel/snake case)    │
└───────────┬───────────┘             └───────────┬───────────┘
            │                                     │
            └──────────────────┬──────────────────┘
                               ▼
┌─────────────────────────────────────────────────────────────┐
│ 2. Reciprocal Rank Fusion (RRF: Top-20 candidates)          │
└──────────────────────────────┬──────────────────────────────┘
                               ▼
┌─────────────────────────────────────────────────────────────┐
│ 3. Cross-Encoder Re-ranker (ms-marco-MiniLM -> Top-5)       │
└──────────────────────────────┬──────────────────────────────┘
                               ▼
┌─────────────────────────────────────────────────────────────┐
│ 4. Guardrails (Confidence threshold & injection isolation)  │
└──────────────────────────────┬──────────────────────────────┘
                               ▼
┌─────────────────────────────────────────────────────────────┐
│ 5. Generation (Model-agnostic: Claude / GPT / Groq / Local) │
│    + Inline File:Line Citations + SSE Streaming + Langfuse  │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Ingestion Pipeline & Real-Time Dynamic Ingestion

RepoMind processes entire codebases into structured semantic chunks using AST parsing:

1. **AST-Based Code Chunking (`coderag/ingestion/chunk_code.py`)**:
   - Uses `ast` syntax tree traversal to chunk cleanly at class, function, and method boundaries.
   - Preserves complete function signatures, docstrings, and decorator metadata.
   - Eliminates mid-function splits and syntax breaks common in token-length splitters.
2. **Markdown Hierarchy Chunking (`coderag/ingestion/chunk_docs.py`)**:
   - Parses heading levels (`#`, `##`, `###`) to maintain contextual breadcrumbs (`Installation > Prerequisites > Python`).
3. **GitHub Issues & Threads (`coderag/ingestion/chunk_issues.py`)**:
   - Indexes open/closed GitHub issues, author discussions, and resolution comments for troubleshooting context.
4. **Real-time Ingest Modal with Server-Sent Events (SSE)**:
   - Users can ingest any GitHub repository directly from the UI via the **Repositories** menu, header switcher, or composer attachment button.
   - Streams live stage progress: `Clone` → `AST` → `BM25` → `Embed` → `Qdrant` → `Done`.

---

## 3. Hybrid Retrieval & Re-ranking

| Stage | Component | Responsibility |
|---|---|---|
| **Query Routing** | `router.py` | Classifies intent into `code`, `doc`, or `issue` with payload filtering to prevent cross-domain pollution. |
| **Sparse Retrieval** | `bm25_search.py` | BM25 index with camelCase and snake_case code tokenization for exact variable, symbol, and function names. |
| **Dense Retrieval** | `dense_search.py` | `BAAI/bge-small-en-v1.5` embeddings stored in Qdrant (supports embedded disk storage, in-memory, or cloud). |
| **Rank Fusion** | `hybrid_search.py` | Reciprocal Rank Fusion (RRF with $k=60$) combining sparse and dense rankings into Top-20 candidates. |
| **Cross-Encoder Re-ranking** | `reranker.py` | `cross-encoder/ms-marco-MiniLM-L-6-v2` cross-attends query and code candidates to produce the final Top-5 high-precision chunks. |
| **Anti-Hallucination Guardrails** | `guardrails.py` | Evaluates cross-encoder logit confidence against a strict threshold (`-4.5`). Out-of-scope queries return a safe, graceful refusal. |

---

## 4. Evaluation Benchmark (Proof of Retrieval Quality)

Evaluated against a hand-crafted ground truth benchmark (`coderag/eval/qa_dataset.json` covering code lookups, architecture patterns, and out-of-scope negative queries):

| Configuration | Hit Rate (Recall@5) | Citation Accuracy | Avg Latency | Notes |
|---|---|---|---|---|
| **Baseline (Dense Vector Only)** | 60.0% | 50.0% | 18.2 ms | Struggles with exact symbol names like `handleAuthToken` |
| **Hybrid (BM25 + Dense RRF)** | 90.0% | 80.0% | 22.4 ms | Exact keyword precision combined with semantic similarity |
| **RepoMind Full (Hybrid + Cross-Encoder Rerank + Guardrail)** | **100.0%** | **100.0%** | 35.8 ms | Re-ranker eliminates false positives; guardrail correctly catches negative queries |

> *Evaluated across 10 ground-truth `psf/requests` Q&A pairs (5 code, 1 doc, 2 issue, 2 negative out-of-scope) using a deterministic mock-LLM CI harness (`eval.yml`) for zero-cost reproducibility; latency reflects retrieval + cross-encoder reranking + mock generation.*

> **Key takeaway for technical interviews:** Dense embeddings alone miss specific function names and variable symbols that are not semantically descriptive. By pairing code-tokenized BM25 with dense vectors using Reciprocal Rank Fusion and cross-encoder re-ranking, we achieve a **40% absolute lift in retrieval hit rate** and **50% lift in citation accuracy**.

---

## 5. Studio Frontend UI & Agent Experience

RepoMind features a clean, Notion-inspired developer workspace built with **Next.js 14**, **React**, and **Motion** (`motion/react`):

- **Studio Workspace & Adaptive Themes**:
  - Matte light and dark themes (`#FFFFFF` / `#18181B`) with subtle hairline borders, `Inter` + `JetBrains Mono` typography, and a slim right-side utility rail.
  - Overlapping pastel hero badge cluster and starter prompt cards for quick repository exploration.
- **Collapsible Workspace Sidebar**:
  - Filterable chat history (`Recents`), active repository indicator (`Projects`), live indexed chunk counter, and multi-session persistence backed by `localStorage`.
- **Live Agent Activity Stream**:
  - Real-time SSE `agent_step` timeline displaying query routing, hybrid retrieval, cross-encoder reranking, and guardrail verification (`Checked N sources · Xms`), collapsible once generation finishes.
- **Layered Prompt Composer**:
  - Auto-growing textarea (`field-sizing: content` with fallback) and IME-safe `Enter` submission, paired with a tucked repository context bar (`AST · BM25 · Qdrant`).
  - Built-in **Retrieval Scope** toggle (`Auto` / `Code` / `Docs`) mapped to `filter_type`, plus **Stop** cancellation (`AbortController`) and **Copy** / **Retry** response actions.
- **Model Selector & Dynamic Groq API Key Management**:
  - Switch between Groq models (`qwen/qwen3.8-27b`, `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `allam-2-7b`) and the offline deterministic assistant (`mock-code-expert`), with backend support for OpenAI and Anthropic.
  - Automatic detection of server-level `GROQ_API_KEY` in `.env` with optional client-side override stored in browser `localStorage`.
- **Structured Markdown & Interactive Citations**:
  - Full GitHub-Flavored Markdown (`remark-gfm`) tables, language-tagged code blocks with copy buttons, clickable `[1]` citation pills, and expandable source snippets linked to GitHub line ranges.

---

## 6. API Reference

The FastAPI backend exposes the following REST and SSE endpoints:

- `GET /health`: Returns service health status, connected vector database status, active repository name, commit SHA, indexed chunk count, and `has_groq_key` detection.
- `POST /query`: SSE streaming endpoint. Accepts `query`, `provider`, `model`, `filter_type`, `top_k`, and optional client-provided `api_key`. Streams live `agent_step`, `status`, token-by-token `token`, and final `done` events with retrieved sources and trace metadata.
- `POST /retrieve`: Raw retrieval endpoint returning hybrid RRF and cross-encoder ranked candidate chunks without triggering LLM generation.
- `POST /reindex`: SSE streaming endpoint for on-demand repository cloning, AST chunking, embedding, and indexing.

---

## 7. Quickstart

### Option A: Local Development (Zero Docker required)

```bash
# 1. Install dependencies
pip install -r requirements.txt

# 2. Configure environment
cp .env.example .env

# 3. Start FastAPI backend (runs with embedded Qdrant out-of-the-box!)
uvicorn coderag.api:app --reload --port 8000
```

Run frontend:
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000` to interact with RepoMind.

### Option B: Docker Compose (One-Command Run)

```bash
docker compose up --build
```

---

## 8. Running Tests & Evaluation

```bash
# Run unit & integration test suite
pytest tests/ -v

# Run workspace ingestion + comparative evaluation benchmark
python scripts/run_benchmark.py

# Or run evaluation against currently indexed store
python -m coderag.eval.run_eval
```

---

