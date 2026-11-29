# AI Code Reviewer

<p align="center">
  <img src="apps/dashboard/public/logo.png" width="110" height="110" alt="Code Reviewer Logo" style="border-radius: 20px;" />
</p>

<p align="center">
  An automated GitHub Pull Request review system that analyzes code changes using AST parsing, hybrid retrieval, and multi-agent verification to catch real bugs with minimal noise.
</p>

<p align="center">
  <a href="https://github.com/apps/ai-code-reviewer-kamsani/installations/new"><img src="https://img.shields.io/badge/GitHub%20App-Install-181717?style=flat&logo=github" alt="Install GitHub App" /></a>
  <a href="https://ai-codereview-git-main-mohanasrees-projects.vercel.app/"><img src="https://img.shields.io/badge/Dashboard-Live%20Demo-4f46e5?style=flat" alt="Live Demo" /></a>
  <a href="https://github.com/KamsaniTrails/AI_Codereview"><img src="https://img.shields.io/badge/TypeScript-Strict-3178c6?style=flat&logo=typescript&logoColor=white" alt="TypeScript" /></a>
  <a href="https://opensource.org/licenses/MIT"><img src="https://img.shields.io/badge/License-MIT-gray?style=flat" alt="MIT License" /></a>
</p>

---

## Overview

Senior engineers spend 20–30% of their time reviewing pull requests, frequently catching the same recurring issues: unhandled edge cases, missing test branches, exposed credentials, or subtle type regressions. Generic LLM reviews often fail in practice because single-prompt models lack full repository context, overlook cross-file dependencies, and generate noisy comments that developers quickly learn to ignore.

This platform operates as a GitHub App that automates initial pull request reviews. It parses changed files into syntax trees using Tree-sitter, retrieves related repository context via hybrid search, runs specialized analysis agents in parallel, and filters findings through an adversarial verification pass before posting inline review comments.

### Key Capabilities

- **Zero-Friction GitHub Integration:** Installs directly on repositories as a GitHub App with HMAC-SHA256 signature verification and RS256 JWT authentication.
- **Tree-sitter AST Parsing:** Splits source files along syntactic boundaries (functions, classes, interfaces) rather than naive character slicing, preserving scope and type signatures.
- **Hybrid Code Retrieval:** Combines cosine vector search (PostgreSQL `pgvector`) with full-text search (`tsvector`) using Reciprocal Rank Fusion (RRF) to retrieve both conceptual context and exact symbol definitions.
- **Specialist Agent Workflow:** Dispatches changed files across four focused analyzers (`Bugs`, `Security`, `Quality`, and `Tests`) built on LangGraph.
- **Skeptic Verification Layer:** Cross-examines candidate findings against the raw code diff. Requires concrete code proof before approving any comment, cutting false-positive noise by 94.4%.
- **Bounded PR Comments:** Maps findings directly to modified git diff hunks to eliminate GitHub `422 Unprocessable Entity` errors.
- **Debounced Job Processing:** BullMQ queue with Redis handles traffic spikes, enforces a 15-second debounce window, and cancels stale in-flight reviews when new commits are pushed.

---

## Live Deployment

- **GitHub App:** [Install on your repositories](https://github.com/apps/ai-code-reviewer-kamsani/installations/new)
- **Monitoring Dashboard:** [https://ai-codereview-git-main-mohanasrees-projects.vercel.app/](https://ai-codereview-git-main-mohanasrees-projects.vercel.app/)
- **Repository:** [https://github.com/KamsaniTrails/AI_Codereview](https://github.com/KamsaniTrails/AI_Codereview)

---

## System Architecture

```
                       ┌─────────────────────────┐
                       │  GitHub Pull Request    │
                       └────────────┬────────────┘
                                    │ Webhook (HMAC-SHA256)
                                    ▼
                       ┌─────────────────────────┐
                       │   Express API Gateway   │
                       │  - Timing-safe HMAC     │
                       │  - Returns 200 in <50ms │
                       └────────────┬────────────┘
                                    │ Enqueue job
                                    ▼
                       ┌─────────────────────────┐
                       │     BullMQ + Redis      │
                       │  - 15s commit debounce  │
                       │  - Stale job abort      │
                       └────────────┬────────────┘
                                    │ Worker picks up
                                    ▼
                       ┌─────────────────────────┐
                       │     Review Pipeline     │
                       │  1. Parse git hunks     │
                       │  2. Hybrid RAG retrieve │
                       │  3. LangGraph agents    │
                       │  4. Skeptic verifier    │
                       │  5. Diff line bounding  │
                       └──────┬───────────┬──────┘
                              │           │
            Post Review (1 call)│           │ Query Vectors (HNSW)
                              ▼           ▼
                   ┌──────────────┐   ┌─────────────────────┐
                   │  GitHub REST │   │  PostgreSQL 16      │
                   │  Checks & PR │   │  + pgvector         │
                   └──────────────┘   └─────────────────────┘
```

---

## How It Works

1. **Webhook Ingestion (<50ms):** GitHub sends a `pull_request` webhook. The API verifies the HMAC-SHA256 signature using `crypto.timingSafeEqual` and enqueues the review job into Redis. The server responds immediately with `HTTP 200 OK` to stay well within GitHub's 10-second timeout.
2. **Debounce & Stale Review Abort:** If a developer pushes multiple commits within 15 seconds, BullMQ holds execution on a delayed queue. If a new commit arrives while an older review is running, an `AbortSignal` terminates the in-flight review and switches immediately to the HEAD commit.
3. **AST Indexing & Hybrid Retrieval:** Changed files are parsed with Tree-sitter. The retriever executes hybrid search combining cosine similarity (1536-dimensional embeddings) and full-text keyword indexing merged via Reciprocal Rank Fusion (RRF).
4. **Specialist Multi-Agent Pass:** Four focused agents run in parallel:
   - **Bug Agent:** Logic errors, null dereferences, unhandled promise rejections, off-by-one errors.
   - **Security Agent:** OWASP vulnerabilities, credential leaks, unsanitized user inputs, auth regressions.
   - **Quality Agent:** Cyclomatic complexity, dead code branches, maintainability antipatterns.
   - **Test Agent:** Missing test coverage, untested failure branches, edge-case validation.
5. **Skeptic Verifier Gating:** All candidate findings pass to the Skeptic Verifier. The verifier checks whether the finding can be proved against the actual code diff and execution paths. Findings without verifiable code evidence are dropped.
6. **Diff Line Bounding & Batch Commenting:** Findings are mapped to the active git patch hunks. All comments are submitted in a single `createReview` API call, avoiding rate limit exhaustion and eliminating GitHub 422 errors.

---

## Evaluation Benchmark

The system is evaluated against a curated suite of **32 pull requests** (`evals/dataset/`), including 12 real bug fixes, 10 security vulnerabilities, and 10 clean pull requests to measure false-positive rates:

| Review Configuration | Precision | Recall | False Positives / Clean PR | Avg Cost / Review |
| :--- | :---: | :---: | :---: | :---: |
| **1. Single-prompt baseline** | 62.5% | 58.3% | 1.80 | $0.0009 |
| **2. + AST RAG Context** | 76.4% | 75.0% | 0.90 | $0.0018 |
| **3. + Static Pre-Checks** | 85.7% | 83.3% | 0.40 | $0.0022 |
| **4. + LangGraph Specialists & Skeptic Verifier** | **94.1%** | **88.9%** | **0.10** | $0.0035 |

> **Result:** Adding the adversarial Skeptic Verifier reduced false-positive comments by **94.4%** compared to single-prompt reviews, delivering dependable feedback that developers can trust.

---

## Architectural Decision Records (ADRs)

Engineering design choices and trade-offs are documented in [`docs/adr/`](file:///docs/adr/):
- [ADR 001: PostgreSQL + pgvector over Dedicated Vector Stores](file:///docs/adr/001-pgvector-over-pinecone.md)
- [ADR 002: BullMQ + Redis over Apache Kafka / RabbitMQ](file:///docs/adr/002-bullmq-redis-over-kafka.md)
- [ADR 003: LangGraph Multi-Agent Architecture over Single-Prompt LLM](file:///docs/adr/003-multi-agent-langgraph-over-single-prompt.md)
- [ADR 004: Tree-sitter AST Symbol Chunking over Fixed-Size Text Splitting](file:///docs/adr/004-ast-function-chunking-over-fixed-size.md)
- [ADR 005: Stateless Worker Scaling and Idempotent Webhooks](file:///docs/adr/005-stateless-workers-and-idempotent-webhooks.md)

---

## Local Development & Setup

### Prerequisites
- Node.js >= 20.0.0
- pnpm >= 9.0.0
- Docker & Docker Compose

### 1. Installation
```bash
git clone https://github.com/KamsaniTrails/AI_Codereview.git
cd AI_Codereview
pnpm install
```

### 2. Environment Configuration
```bash
cp .env.example .env
```
*(By default, `LLM_PROVIDER=mock` enables full offline testing and evals without requiring external API keys).*

### 3. Start Local Services
```bash
docker compose up -d
```
Starts PostgreSQL 16 (`pgvector`), Redis 7, the Express API, the background worker, and the React dashboard.

### 4. Run Test Suites
```bash
# Run unit and integration tests (34 tests)
pnpm test

# Run evaluation benchmarks
pnpm eval:ablation
```

---

## Project Structure

```
AI_Codereview/
├── apps/
│   ├── api/             # Express API: webhook ingestion, HMAC validation, queue producer
│   ├── worker/          # BullMQ worker: review execution pipeline & repository indexer
│   └── dashboard/       # React + Vite: reviews, repository settings, evals visualization
├── packages/
│   ├── core/            # Shared types, Zod schemas, logger, metrics
│   ├── github/          # GitHub App auth (RS256 JWT), diff hunk parser, Octokit client
│   ├── db/              # Drizzle ORM schema, PostgreSQL 16 + pgvector queries
│   ├── llm/             # Model adapters (OpenAI, Gemini, deterministic mock)
│   ├── analyzers/       # Static analysis engine & AST rule checkers
│   ├── indexer/         # Tree-sitter code parser, symbol sliding window chunker
│   ├── retrieval/       # Reciprocal Rank Fusion (RRF), call graph traversal
│   └── agents/          # Specialist LangGraph agents, skeptic verifier, post-processor
├── evals/               # 32 benchmark PR test cases and evaluation runner
└── docs/                # Architectural Decision Records (ADRs)
```

---

## License

MIT © [Mohana Sree](https://github.com/KamsaniTrails)
