<div align="center">

# VectiQ — Semantic Space Studio

**Interactive 384D Sentence Embedding Explorer, Contrastive Vector Steering Workbench, 3D UMAP Visualizer, and Affect Verification Studio**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-vectiq.pages.dev-0F766E?style=for-the-badge&logo=cloudflarepages&logoColor=white)](https://vectiq.pages.dev)
[![Backend API](https://img.shields.io/badge/Backend%20API-Railway-1B2E4B?style=for-the-badge&logo=railway&logoColor=white)](https://vectiq-production.up.railway.app)
[![API Health](https://img.shields.io/badge/API%20Health-%2Fapi%2Fv1%2Fhealth-16A34A?style=for-the-badge&logo=fastapi&logoColor=white)](https://vectiq-production.up.railway.app/api/v1/health)

[![Frontend](https://img.shields.io/badge/Frontend-React%2018%20%2B%20TypeScript%20%2B%20Vite-2563EB?style=flat-square&logo=typescript&logoColor=white)](#12-technology-stack)
[![React](https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=black)](#12-technology-stack)
[![Backend](https://img.shields.io/badge/Backend-FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)](#12-technology-stack)
[![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?style=flat-square&logo=python&logoColor=white)](#12-technology-stack)
[![ML Engine](https://img.shields.io/badge/ML-all--MiniLM--L6--v2%20%7C%20RoBERTa%20%7C%20UMAP-7C3AED?style=flat-square)](#8-core-algorithms-and-mathematical-formulas)

### 🚀 [**Open Live Application → https://vectiq.pages.dev**](https://vectiq.pages.dev)

> **Backend API Base URL:** https://vectiq-production.up.railway.app · **Health Endpoint:** https://vectiq-production.up.railway.app/api/v1/health · **API Docs:** https://vectiq-production.up.railway.app/docs

</div>

---

<details>
<summary><strong>📑 Table of Contents (Click to Expand / Navigate)</strong></summary>

1. [Project Overview](#1-project-overview)
2. [Live Demo](#2-live-demo)
3. [Problem Statement](#3-problem-statement)
4. [Our Solution](#4-our-solution)
5. [Key Features](#5-key-features)
6. [How VectiQ Works](#6-how-vectiq-works)
7. [Technical Architecture](#7-technical-architecture)
8. [Core Algorithms and Mathematical Formulas](#8-core-algorithms-and-mathematical-formulas)
9. [Vector Steering Explanation](#9-vector-steering-explanation)
10. [Semantic Map and UMAP Visualization](#10-semantic-map-and-umap-visualization)
11. [Sentiment and Emotion Analysis](#11-sentiment-and-emotion-analysis)
12. [Technology Stack](#12-technology-stack)
13. [Project Structure](#13-project-structure)
14. [Installation and Local Setup](#14-installation-and-local-setup)
15. [Backend Configuration](#15-backend-configuration)
16. [Frontend Configuration](#16-frontend-configuration)
17. [API Endpoints](#17-api-endpoints)
18. [Testing and Evaluation](#18-testing-and-evaluation)
19. [Deployment Architecture](#19-deployment-architecture)
20. [Mobile and Desktop Browser Support](#20-mobile-and-desktop-browser-support)
21. [Screenshots / Demo Gallery](#21-screenshots--demo-gallery)
22. [Limitations and Future Improvements](#22-limitations-and-future-improvements)
23. [Contributors](#23-contributors)
24. [License](#24-license)

</details>

---

## 1. Project Overview

**VectiQ (Semantic Space Studio)** is a full-stack ML interpretability, vector steering, and semantic visualization workbench. It encodes English sentences into 384-dimensional unit-normalized vectors with `sentence-transformers/all-MiniLM-L6-v2`, derives interpretable post-hoc concept axes from contrasting reference anchors, steers vectors algebraically in full 384D space, projects points onto a frozen 3D UMAP manifold, and runs dual transformer sentiment (`cardiffnlp/twitter-roberta-base-sentiment-latest`) and multi-emotion (`SamLowe/roberta-base-go_emotions`) analysis backed by percentage-based human verification in SQLite.

All ML inference, distance metrics, steering math, and UMAP transformations execute in the Python/FastAPI backend. The React + TypeScript frontend consumes the schema contract in [contracts/api-contract.md](contracts/api-contract.md) and never runs client-side embeddings or simulated ML metrics.

---

## 2. Live Demo

| Resource | Live URL | Purpose |
|---|---|---|
| **Web Application (Frontend)** | [https://vectiq.pages.dev](https://vectiq.pages.dev) | Interactive Landing Page, Overview, Semantic Explorer, Vector Steering, Comparison Lab, and Evaluation Dashboard |
| **Backend API Root** | [https://vectiq-production.up.railway.app](https://vectiq-production.up.railway.app) | Service metadata & version response |
| **Health & Readiness Probe** | [https://vectiq-production.up.railway.app/api/v1/health](https://vectiq-production.up.railway.app/api/v1/health) | Live model load, UMAP fit status, and corpus count |
| **Interactive API Docs** | [https://vectiq-production.up.railway.app/docs](https://vectiq-production.up.railway.app/docs) | Swagger UI for all `/api/v1/*` endpoints |

> **First-Request Note:** Because the Railway backend runs three PyTorch/HuggingFace transformer models, a cold-started container may take extra startup time while warming caches. The `/api/v1/health` endpoint reports `200 OK` (`"status": "healthy"`) once embeddings and UMAP artifacts are ready.

---

## 3. Problem Statement

Sentence embeddings drive search, RAG, clustering, and classification, yet high-dimensional representation spaces remain opaque:

1. **No intuitive visibility:** Researchers and students rarely see where sentences sit relative to semantic domains or why retrieval neighbors change.
2. **Opaque representation edits:** Adjusting attributes such as sentiment, technicality, or formality typically requires model fine-tuning or external generation rather than inspecting continuous algebraic directions in the frozen embedding space.
3. **Confusing visualization distortion with semantic math:** Plotting low-dimensional projections without verifying trustworthiness, continuity, and transform repeatability can mislead users about true high-dimensional similarity.
4. **Conflated affect & unverified labels:** Polarity (positive/negative/neutral) is frequently mixed with discrete emotion classes, and human annotators rarely have tools to enter mixed-emotion percentages while preserving immutable model predictions.

---

## 4. Our Solution

VectiQ addresses these gaps with strict architectural separation and honest mathematical guardrails:

- **Frozen 384D Semantic Foundation:** Uses `sentence-transformers/all-MiniLM-L6-v2` without retraining model weights, computing all similarity, steering, and preservation scores strictly in 384D Euclidean/cosine space.
- **Post-Hoc Contrastive Axes:** Derives unit directions $D = \text{normalize}(\text{mean}(P) - \text{mean}(N))$ over balanced contrastive poles in the 360-sentence synthetic corpus ([backend/data/corpus.csv](backend/data/corpus.csv)).
- **Frozen UMAP Reference Frame:** Fits UMAP (`n_components=3`, `metric="cosine"`, `random_state=42`) once on the reference corpus, persists disk artifacts, and maps new/steered points via `umap.transform(...)` without re-fitting.
- **Separate Sentiment & Emotion Inference + Human Audit:** Runs RoBERTa sentiment and GoEmotions multi-emotion classification cleanly separated from vector steering, paired with SQLite-backed mixed-emotion percentage verification (`sum = 100%`) and dual `AI Model Predictions` vs. `Human-Confirmed Results` graph modes.

---

## 5. Key Features

- **Editorial Landing & Guided Onboarding:** Plain-language + technical overview on `/`, plus an interactive **Guide & Glossary Modal** with walkthrough cards, searchable research terms, and role-based entry pathways.
- **Interactive 2D / 3D Semantic Explorer (`/explorer`):** Inspect 360 curated corpus sentences across 6 domains (`sentiment`, `technical`, `formal`, `casual`, `education`, `business`), filter by category/emotion/sentiment/search query, project custom sentences, and toggle graph coloring between **Category**, **AI Model Predictions**, and **Human-Confirmed Results**.
- **Contrastive Vector Steering (`/steering`):** Adjust steering strength $\alpha \in [-1.0, +1.0]$ across `positive_sentiment`, `technical_tone`, and `formal_tone`; inspect 384D angle/cosine drift, UMAP displacement vectors, and before/after nearest-neighbor shifts.
- **Local Clause-Preserving Emotion Transformation (`/steering`):** Rewrite a sentence toward a target emotion (`excited`, `joy`, `sadness`, `anger`, `fear`, `surprise`, `love`, `disgust`, `neutral`) with automated verification against RoBERTa sentiment, GoEmotions probability, 384D cosine preservation, negation parity, and entity/number retention.
- **Side-by-Side Comparison Lab (`/comparison`):** Run **Original vs. Steered Vector Diff** with a live unit-arc geometry SVG, nearest-neighbor overlap, and a **Multi-Sentence Geometric & Affect Compare** tool (`2–6` sentences, pairwise cosine similarity, Euclidean distance, relationship tags, and shared neighbors).
- **Scientific Evaluation Dashboard (`/evaluation`):** Sweep customizable strength schedules (5-point, 9-point, 17-point) and audit Goal 1 (Controllability: Spearman $\rho$, Pearson $r$, linearity $R^2$, displacement alignment), Goal 2 (Preservation: unit-norm checks, cosine retention, Jaccard neighbor stability), Goal 3 (UMAP Fidelity: 2D vs. 3D Trustworthiness, Continuity, Top-K overlap, Kruskal Stress-1, Repeatability), plus **Human-Confirmed Emotion Evaluation Summary** metrics (accuracy, weighted precision/recall/F1).
- **Percentage-Based Mixed-Emotion Verification:** Confirm or override predictions with single or multi-emotion percentages (9 canonical categories summing to 100%, or flag `Uncertain`), keeping immutable timestamps and correction audit history in SQLite.

---

## 6. How VectiQ Works

1. **Startup Initialization:** The backend loads the 360-sentence corpus ([corpus.csv](backend/data/corpus.csv)), initializes `all-MiniLM-L6-v2`, loads/fits 3D UMAP (`artifacts/`), extracts the three contrastive concept directions, and initializes RoBERTa + GoEmotions + corpus affect cache + SQLite review DB.
2. **Analyze & Explore:** Entering a sentence in Semantic Explorer encodes its 384D vector, projects it onto the frozen 3D UMAP manifold, classifies sentiment and emotion with confidence/margin uncertainty gating, and persists an immutable baseline record in SQLite.
3. **Steer Geometrically:** Adjusting $\alpha$ applies $E' = \text{normalize}(E + \alpha \cdot D)$ on the 384D hypersphere, projects both $E$ and $E'$ into 3D UMAP, retrieves nearest neighbors in 384D space, and reports movement and preservation telemetry.
4. **Verify & Evaluate:** Reviewers submit confirmed or percentage-based mixed-emotion corrections without altering AI baseline records, toggle the Semantic Map immediately between AI and human views, or run multi-strength sweeps in the Evaluation Dashboard.

---

## 7. Technical Architecture

VectiQ follows a strict client-server ML separation: **FastAPI owns 100% of ML compute and SQLite persistence**, while the **React/TypeScript client handles state, Plotly 2D/3D WebGL/SVG rendering, and user controls**.

```mermaid
flowchart TB
    subgraph Client["Frontend SPA - Cloudflare Pages or Nginx Docker"]
        UI["React 18 + TypeScript + Vite\nRoutes: / /overview /explorer /steering /comparison /evaluation"]
        Plot["Plotly.js 2D / 3D Scatter + Charts"]
        API["Axios Client (VITE_API_BASE_URL)\nStrict API Contract Consumer"]
        UI --> Plot
        UI --> API
    end

    subgraph Server["Backend API - FastAPI on Railway"]
        Router["REST Router /api/v1/*\nhealth config semantic-map steer compare evaluate emotions/*"]
        Embed["EmbeddingService\nall-MiniLM-L6-v2 (384D L2-norm)"]
        Steer["SteeringService\nContrastive Directions D & Cosine Metrics"]
        UMAP["SemanticMapService\nFrozen 3D UMAP + Manifold Metrics"]
        Affect["AffectAnalysisService\nRoBERTa Sentiment + GoEmotions"]
        Transform["EmotionTransformService\nLocal Clause Rewriter + ML Verifier"]
        Eval["EvaluationService\nMulti-Strength Sweeps & Stability"]
        Store[("SQLite Review Store\nemotion_reviews.db")]
        Artifacts[("Mounted Volume /data/artifacts\nmanifest, .npy, umap_model.joblib, affect cache")]
        Corpus[("Reference Corpus\nbackend/data/corpus.csv (360 rows)")]
        HF[("Ephemeral Model Cache\nHF_HOME=/tmp/huggingface")]

        Router --> Embed
        Router --> Steer
        Router --> UMAP
        Router --> Affect
        Router --> Transform
        Router --> Eval
        Router --> Store
        Embed -. loads .-> HF
        Affect -. loads .-> HF
        UMAP <--> Artifacts
        Affect <--> Artifacts
        Corpus --> Embed
    end

    API -- "HTTPS JSON REST + CORS" --> Router
```

<details>
<summary><strong>Click to inspect Backend Startup &amp; Artifact Caching Flow</strong></summary>

- `ServiceContainer.initialize()` verifies `corpus.csv` SHA hash and loads `all-MiniLM-L6-v2`.
- If `manifest.json`, `corpus_embeddings.npy`, `corpus_coords_3d.npy`, and `umap_model.joblib` in `ARTIFACTS_DIR` match the dataset hash, model ID, and UMAP hyperparameters, startup loads cached arrays directly instead of refitting UMAP.
- Otherwise, VectiQ encodes all 360 reference sentences, fits UMAP once (`n_components=3, n_neighbors=15, min_dist=0.1, metric="cosine", random_state=42`), warms up `transform()`, and writes artifacts atomically.
- Corpus sentiment/emotion predictions cache to `corpus_affect_cache_v1.json` in `ARTIFACTS_DIR`. When `LOW_MEMORY_MODE=true`, RoBERTa and GoEmotions load sequentially in `bfloat16` and explicitly release memory after batch scoring.

</details>

---

## 8. Core Algorithms and Mathematical Formulas

### 1. Contrastive Concept Direction ($D$)
Given positive anchor embeddings $P$ and negative anchor embeddings $N$ from the reference corpus (30 positive vs. 30 negative examples per concept):

$$D = \frac{\mu_P - \mu_N}{\|\mu_P - \mu_N\|_2}, \quad \mu_P = \frac{1}{|P|}\sum_{p \in P} p, \quad \mu_N = \frac{1}{|N|}\sum_{n \in N} n$$

### 2. Normalized Vector Steering ($E'$)
Given L2-normalized sentence embedding $E \in \mathbb{R}^{384}$ ($\|E\|_2 = 1$), concept direction $D \in \mathbb{R}^{384}$ ($\|D\|_2 = 1$), and strength $\alpha \in [-1.0, +1.0]$ (`E' = normalize(E + alpha * D)`):

$$E' = \text{normalize}(E + \alpha \cdot D) = \frac{E + \alpha \cdot D}{\|E + \alpha \cdot D\|_2}$$

*(When $\alpha = 0.0$, VectiQ returns an exact copy of $E$, yielding zero drift.)*

### 3. Semantic Preservation, Movement, and Concept Alignment
- **Concept Score / Alignment:** $s(v, D) = \cos(v, D) = v \cdot D$
- **Semantic Preservation Score:** $\text{pres}(E, E') = \cos(E, E') = E \cdot E'$
- **Cosine Distance & Angular Drift:**

$$d_{\cos}(E, E') = 1 - \cos(E, E'), \quad \theta = \arccos(\text{clip}(E \cdot E', -1, 1))$$

- **384D Euclidean Drift:** $\|E' - E\|_2$
- **Neighbor Stability (Jaccard over top-k 384D cosine nearest neighbors):**

$$J_k(E, E') = \frac{|N_k(E) \cap N_k(E')|}{|N_k(E) \cup N_k(E')|}$$

### 4. Dimensionality Reduction Fidelity Metrics
Implemented in [manifold_metrics.py](backend/app/services/manifold_metrics.py):
- **Venna & Kaski Trustworthiness $T(k)$ & Continuity $C(k)$:** Rank-penalized local neighborhood preservation comparing 384D cosine distances against 3D UMAP and 2D `(x, y)` slice Euclidean distances.
- **Kruskal Stress-1:** Normalized pairwise distance distortion after optimal scaling between high-D and low-D pairwise distances, alongside global Pearson $r$ and Spearman $\rho$ correlations.

---

## 9. Vector Steering Explanation

### How Steering Works
1. Your input text is encoded by `sentence-transformers/all-MiniLM-L6-v2` into a unit vector $E \in \mathbb{R}^{384}$.
2. VectiQ adds $\alpha \cdot D$ ($\alpha \in [-1.0, +1.0]$) along one of three contrastive axes and re-normalizes onto the 384D unit hypersphere to produce $E'$:
   - `positive_sentiment` (*Negative Sentiment ↔ Positive Sentiment*)
   - `technical_tone` (*Colloquial / Simple ↔ Technical / Analytical*)
   - `formal_tone` (*Casual / Informal ↔ Formal / Professional*)
3. **Why re-normalization matters:** Because cosine similarity depends on angle rather than raw length, re-normalizing keeps $\|E'\|_2 = 1.0$, bounds drift smoothly, and guarantees comparable similarity scores.

### Important Distinction: Embedding Steering vs. Text Rewriting

> **Critical Methodological Distinction:**
>
> - **Vector Steering (`POST /api/v1/steer`)** modifies the **384D vector representation $E'$** — it does **NOT** decode $E'$ back into newly generated English text. Nearest corpus sentences displayed alongside $E'$ are **geometric proxies** retrieved via 384D cosine similarity from the 360-sentence corpus to help interpret where the vector moved.
> - **Emotion Transformation (`POST /api/v1/emotions/transform`)** is a **separate clause-preserving local rewriting pipeline** (`local_clause_rewriter_ml_verified`) that generates linguistic candidate rewrites using structured templates while auditing negation polarity, numeric/entity retention, 384D cosine preservation against `all-MiniLM-L6-v2`, and target emotion attainment via RoBERTa/GoEmotions. It does **not** use vector-to-text decoding or external generative LLM API calls.

---

## 10. Semantic Map and UMAP Visualization

- **Canonical 360-Sentence Corpus:** Stored in balanced round-robin category order (`60` sentences per category across `sentiment`, `technical`, `formal`, `casual`, `education`, `business`) inside [backend/data/corpus.csv](backend/data/corpus.csv).
- **Consistent Coordinate System:** UMAP is fitted once (`n_components=3`, `n_neighbors=15`, `min_dist=0.1`, `metric="cosine"`, `random_state=42`). All query sentences and steered points pass through `umap_model.transform(...)` so reference points never shift when you run an experiment.
- **3D Orbit vs. 2D Slice:** Semantic Space plots support **3D interactive orbit** (`x, y, z`) and a **2D `(x, y)` slice view** derived from the same canonical 3D UMAP coordinates, plus radial relationship inspection and WebGL-unavailable SVG fallback.
- **Real-Time Graph Sync & Coloring:** The map updates immediately after Human Verification submissions without overwriting original model coordinates or predictions, letting you switch cleanly between **Topic Category**, **AI Model Predictions**, and **Human-Confirmed Results**.

---

## 11. Sentiment and Emotion Analysis

VectiQ explicitly separates **Sentiment Polarity** from **Emotion Classification**:

| Layer | Model / Mechanism | Labels / Outputs | Uncertainty Gating |
|---|---|---|---|
| **Sentiment Polarity** | `cardiffnlp/twitter-roberta-base-sentiment-latest` | `positive`, `neutral`, `negative` | Marks `is_uncertain=true` if max prob `< 0.60` or top-2 margin `< 0.15` |
| **Multi-Emotion Classification** | `SamLowe/roberta-base-go_emotions` (28 GoEmotions classes) | Mapped into `joy`, `sadness`, `anger`, `fear`, `surprise`, `disgust`, `love`, `neutral`, `other` (with exact `raw_top_label` kept) | Marks `is_uncertain=true` if top prob `< 0.45` |
| **Human Verification** | Percentage-based React panel + SQLite (`emotion_reviews.db`) | Multi-emotion percentages across 9 categories totaling **100%** (tolerance `1e-3`), single-emotion `100%`, or **Flag Uncertain** (`uncertain`), plus human sentiment (`positive`, `neutral`, `negative`, `mixed`, `uncertain`) | Original AI outputs remain immutable; `flagged_uncertain` / `unreviewed` records are excluded from confirmed human evaluation accuracy metrics |

---

## 12. Technology Stack

| Layer | Technologies Used (Verified in Repository) |
|---|---|
| **Backend API** | Python 3.11+, FastAPI (`>=0.115.0`), Uvicorn (`>=0.32.0`), Pydantic v2 (`>=2.9.0`), `python-dotenv` |
| **ML & Scientific Stack** | `sentence-transformers` (`all-MiniLM-L6-v2`), `transformers` (RoBERTa Sentiment & GoEmotions), CPU PyTorch, `umap-learn` (`>=0.5.7`), `scikit-learn` (`>=1.5.0`), `scipy` (`>=1.13.0`), `numpy` (`>=2.0.0`), `pandas`, `joblib` |
| **Persistence** | SQLite3 (`emotion_reviews.db`), Disk NumPy / Joblib / JSON UMAP & affect artifacts |
| **Frontend UI** | React `18.3.1`, TypeScript `~5.7.2`, Vite `^6.1.0`, Tailwind CSS `^3.4.17`, React Router DOM `^6.28.2`, Axios `^1.7.9`, Lucide React |
| **Visualization** | Plotly.js `^2.35.3`, `react-plotly.js`, custom inline SVG geometric diagrams & Recharts |
| **Testing** | `pytest` + `httpx` (50 backend tests), Node/esbuild frontend test runner + SSR audit (`runTests.mjs`, `runCompletionAudit.mjs`), standalone scientific benchmark script |
| **Deployment** | Cloudflare Pages (Live Frontend), Railway Docker + Uvicorn + Persistent Volume (Live Backend), Nginx `1.27-alpine` + `nginx.conf.template` (optional Docker frontend config) |

---

## 13. Project Structure

```text
VectiQ/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   │   ├── dependencies.py
│   │   │   └── routes/                 # health, config, semantic_map, steer, compare, evaluate, emotions
│   │   ├── core/                       # config.py, exceptions.py, logging.py
│   │   ├── models/                     # schemas.py, emotion_schemas.py
│   │   ├── services/                   # container, embedding, steering, semantic_map, similarity,
│   │   │                               # affect_analysis, emotion_transform, emotion_review_store,
│   │   │                               # evaluation, manifold_metrics, dataset
│   │   └── main.py                     # FastAPI app, CORS, 1 MiB guard, security headers, lifespan
│   ├── artifacts/                      # Local UMAP & corpus affect cache (excluded in Docker builds)
│   ├── data/
│   │   ├── corpus.csv                  # 360 synthetic reference sentences + contrastive anchors
│   │   └── README.md
│   ├── tests/                          # 9 pytest modules (50 tests total)
│   ├── .dockerignore
│   ├── .env.example
│   ├── Dockerfile
│   ├── pytest.ini
│   ├── railway.json
│   ├── README.md
│   └── requirements.txt
├── contracts/
│   └── api-contract.md                 # Shared frontend-backend API integration specification
├── frontend/
│   ├── public/                         # manifest.webmanifest, vectiq-icon.svg, vite.svg
│   ├── src/
│   │   ├── components/                 # EmotionAnalysisPanel, HumanEmotionVerification, EmotionTransformPanel,
│   │   │                               # MultiSentenceComparePanel, GuideModal, charts/, navigation/, ui/
│   │   ├── context/                    # StudioContext.tsx
│   │   ├── data/                       # glossaryData.ts
│   │   ├── hooks/                      # useStudio.ts, useScrollReveal.ts
│   │   ├── layouts/                    # AppLayout.tsx (desktop sidebar + mobile drawer)
│   │   ├── pages/                      # LandingPage, OverviewPage, SemanticExplorerPage,
│   │   │                               # VectorSteeringPage, ComparisonLabPage, EvaluationDashboardPage
│   │   ├── services/                   # api.ts (VITE_API_BASE_URL resolution), vectiqService.ts
│   │   ├── types/                      # api.ts
│   │   ├── utils/                      # corpusFilters, emotionDistribution, evaluationMetrics, format, webgl, cn
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── tests/                          # TS/React unit & SSR audits + Railway config checks
│   ├── .dockerignore
│   ├── .env.example
│   ├── Dockerfile
│   ├── nginx.conf.template
│   ├── package.json
│   ├── railway.json
│   ├── README.md
│   ├── Staticfile
│   └── vite.config.ts
├── scripts/
│   └── run_scientific_evaluation.py    # Standalone 3-goal quantitative evaluation & baseline script
└── README.md
```

---

## 14. Installation and Local Setup

### Prerequisites
- **Python 3.11+** (tested locally with Python `3.15.2` / containerized on `3.11-slim`)
- **Node.js 20+** and `npm`

<details open>
<summary><strong>1. Start the Backend (Port 8000)</strong></summary>

**Windows PowerShell:**
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**macOS / Linux:**
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

</details>

<details open>
<summary><strong>2. Start the Frontend (Port 5173)</strong></summary>

```bash
cd frontend
npm install
cp .env.example .env   # On Windows PowerShell: copy .env.example .env
npm run dev
```

Open **`http://localhost:5173/`** in your browser. Verify backend readiness at `http://localhost:8000/api/v1/health` and Swagger docs at `http://localhost:8000/docs`.

> **First Local Boot:** On initial launch without cached models, the backend downloads HuggingFace weights (~1.1 GB total across MiniLM, RoBERTa sentiment, and GoEmotions), fits UMAP on `corpus.csv`, and stores reusable artifacts under `backend/artifacts/`. Subsequent startups load cached artifacts in seconds.

</details>

---

## 15. Backend Configuration

All backend settings are loaded in [backend/app/core/config.py](backend/app/core/config.py) and documented in [backend/.env.example](backend/.env.example):

| Variable | Default / Example | Description |
|---|---|---|
| `ENVIRONMENT` | `development` | Set to `production` on Railway to disable automatic `localhost:5173` / `127.0.0.1:5173` CORS fallback |
| `FRONTEND_URL` | `http://localhost:5173` | Primary allowed CORS origin (e.g., `https://vectiq.pages.dev`); single URL, comma-separated, or JSON array |
| `CORS_ORIGINS` | `""` | Optional extra CORS origins merged with `FRONTEND_URL` (trailing slashes stripped; `*` rejected) |
| `DATA_DIR` | `data` | Directory holding `corpus.csv` (never mount an empty volume over `/app/data`) |
| `ARTIFACTS_DIR` | `artifacts` (`Railway: /data/artifacts`) | Persistent storage for `manifest.json`, `corpus_embeddings.npy`, `corpus_coords_3d.npy`, `umap_model.joblib`, and `corpus_affect_cache_v1.json` |
| `EMOTION_REVIEWS_DB_PATH` | `<ARTIFACTS_DIR>/emotion_reviews.db` | SQLite database path storing human verification records and correction history |
| `HF_HOME` | `/tmp/huggingface` (Docker) | HuggingFace model cache path (kept ephemeral in Docker so ~1.1 GB of weights does not fill persistent `/data`) |
| `HF_TOKEN` | `""` | Optional HuggingFace token to avoid Hub download throttling on cold starts |
| `LOW_MEMORY_MODE` | `false` | Set `true` on `< 2 GB` RAM containers to load affect models sequentially in `bfloat16` |
| `MODEL_NAME` | `sentence-transformers/all-MiniLM-L6-v2` | Sentence embedding model (`384` dims, `MAX_SEQUENCE_LENGTH=256`) |
| `SENTIMENT_MODEL_NAME` | `cardiffnlp/twitter-roberta-base-sentiment-latest` | 3-class sentiment polarity classifier |
| `EMOTION_MODEL_NAME` | `SamLowe/roberta-base-go_emotions` | 28-class multi-emotion classifier |
| `SENTIMENT_UNCERTAINTY_PROB_THRESHOLD` | `0.60` | Minimum top sentiment probability before gating as uncertain |
| `SENTIMENT_UNCERTAINTY_MARGIN_THRESHOLD` | `0.15` | Minimum top-1 vs. top-2 sentiment margin before gating as uncertain |
| `EMOTION_UNCERTAINTY_PROB_THRESHOLD` | `0.45` | Minimum top emotion probability before gating as uncertain |
| `UMAP_DIMENSIONS` / `UMAP_N_NEIGHBORS` / `UMAP_MIN_DIST` / `UMAP_METRIC` / `UMAP_RANDOM_STATE` | `3` / `15` / `0.1` / `cosine` / `42` | Deterministic 3D UMAP projection settings |

---

## 16. Frontend Configuration

API URL resolution lives in [frontend/src/services/api.ts](frontend/src/services/api.ts) and [frontend/.env.example](frontend/.env.example):

- **`VITE_API_BASE_URL`:**
  - **Local Development:** `http://localhost:8000` (used automatically in non-production `npm run dev` builds).
  - **Production Build:** Must be supplied **at build time** (`VITE_API_BASE_URL=https://vectiq-production.up.railway.app npm run build` or Cloudflare Pages / Railway Docker build variable) with no trailing slash. Production bundles (`import.meta.env.PROD`) intentionally **never** fall back to `http://localhost:8000`.
  - **Optional Runtime Override:** `globalThis.__VECTIQ_CONFIG__?.apiBaseUrl` takes precedence over build-time `VITE_API_BASE_URL` if injected before app mount.

---

## 17. API Endpoints

All endpoints below are verified in [backend/app/main.py](backend/app/main.py) and [backend/app/api/routes/](backend/app/api/routes/__init__.py). Request payloads are capped at `1 MiB` (`MAX_REQUEST_BODY_BYTES`) and return structured `ErrorResponse` envelopes.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/` | Root API metadata & OpenAPI docs path (`/docs`) |
| `GET` | `/docs` | FastAPI interactive Swagger documentation |
| `GET` | `/api/v1/health` | Service readiness (`healthy` / `degraded`), `model_loaded`, `umap_fitted`, `corpus_size`, `version`, `timestamp` (or `503` if uninitialized) |
| `GET` | `/api/v1/config` | Active model metadata, steering bounds (`-1.0` to `1.0`, step `0.05`), supported concept catalog, and UMAP settings |
| `GET` | `/api/v1/semantic-map` | Returns 3D UMAP corpus points, cluster summaries, and bounds; supports `include_embeddings`, `category`, `sentiment`, `emotion`, `label_mode` (`human` \| `model`), `search`, and `limit` (`1..1000`, default `250`) |
| `POST` | `/api/v1/steer` | Applies $E' = \text{normalize}(E + \alpha \cdot D)$, projects both $E$ and $E'$ to 3D UMAP, returns 384D neighbors, movement, preservation, and concept scores |
| `POST` | `/api/v1/compare` | Compares 2–6 sentences via 384D cosine/Euclidean matrices, similarity bands, shared neighbors, frozen UMAP coordinates, and RoBERTa/GoEmotions affect predictions |
| `POST` | `/api/v1/evaluate` | Sweeps multiple steering strengths and computes monotonicity (`spearman_correlation`, `pearson_correlation`, `linearity_score`), preservation retention, Jaccard stability, 2D/3D UMAP trustworthiness/continuity/distortion, transform stability, unit-norm checks, and displacement alignment |
| `POST` | `/api/v1/emotions/analyze` | Analyzes a custom sentence (384D embedding, 3D UMAP coords, RoBERTa sentiment, GoEmotions breakdown, enriched neighbors) and creates/returns a persistent SQLite review record |
| `POST` | `/api/v1/emotions/transform` | Runs local clause-preserving emotion rewriting (`excited`, `joy`, `sadness`, `anger`, `fear`, `surprise`, `love`, `disgust`, `neutral`) with ML verification (`verified`, `flagged`, or `rejected`) |
| `POST` | `/api/v1/emotions/reviews` | Persists human confirmation, mixed-emotion percentage correction (`sum = 100%`), or `flag_uncertain` for custom or corpus records without mutating AI predictions |
| `GET` | `/api/v1/emotions/reviews/{record_id}` | Retrieves original immutable AI predictions, current human distribution overlay, and timestamped correction audit log |
| `GET` | `/api/v1/emotions/evaluation-summary` | Computes overall and per-emotion accuracy, macro precision, recall, F1, and agreement across human-confirmed records (excluding `unreviewed` and `flagged_uncertain`) |

---

## 18. Testing and Evaluation

<details>
<summary><strong>Run Verified Backend, Frontend &amp; Scientific Evaluation Commands</strong></summary>

### Backend Tests (`pytest` — 50 tests across 9 modules)
```powershell
cd backend

# Run full test suite (API, steering math, UMAP artifacts, percentage emotion verification,
# real-model ML integration, production CORS & volume checks)
.\venv\Scripts\python.exe -m pytest tests -v --tb=short

# Run faster suite excluding tests explicitly marked @pytest.mark.integration
.\venv\Scripts\python.exe -m pytest -m "not integration" -v
```
*(In the latest full backend run prior to editing only this README, `pytest tests -v --tb=short` reported **50 passed in 31.48s** with 0 failures and 0 skipped tests.)*

### Frontend TypeScript, Unit & SSR Audits
```powershell
cd frontend
npx tsc --noEmit
node tests/runTests.mjs
node tests/runCompletionAudit.mjs
npm run build
```
*(`runTests.mjs` executes evaluation dashboard, percentage emotion verification, guide/glossary, and production/Railway config suites; `runCompletionAudit.mjs` executes completion audit and responsive/PWA/UI SSR checks.)*

### Reproducible Scientific Evaluation Script
```powershell
.\backend\venv\Scripts\python.exe scripts\run_scientific_evaluation.py
```
Evaluates held-out + 5-fold CV steering controllability against neutral and random 384D controls, embedding preservation across strengths, 3D UMAP vs. 2D `(x, y)` slice vs. 2D UMAP control fidelity, and edge-case/NaN validation probes.

</details>

---

## 19. Deployment Architecture

- **Frontend (Live on Cloudflare Pages — [https://vectiq.pages.dev](https://vectiq.pages.dev)):**
  - Root directory: `frontend`
  - Build command: `npm run build` (`tsc -b && vite build`) with environment variable `VITE_API_BASE_URL=https://vectiq-production.up.railway.app`
  - Output directory: `frontend/dist` with SPA fallback routing to `index.html`
  - The repo also contains [frontend/Dockerfile](frontend/Dockerfile), [frontend/nginx.conf.template](frontend/nginx.conf.template), [frontend/.dockerignore](frontend/.dockerignore), and [frontend/railway.json](frontend/railway.json) if deploying the frontend as a containerized Nginx service on Railway.
- **Backend (Live on Railway — [https://vectiq-production.up.railway.app](https://vectiq-production.up.railway.app)):**
  - Root directory: `/backend` (Docker config in [backend/Dockerfile](backend/Dockerfile) and [backend/railway.json](backend/railway.json))
  - Binds dynamically to `0.0.0.0:${PORT}` with `--proxy-headers`, `ENVIRONMENT=production`, and `/api/v1/health` readiness checks
  - Persistent Railway Volume mounted at **`/data`** (`ARTIFACTS_DIR=/data/artifacts`, `EMOTION_REVIEWS_DB_PATH=/data/artifacts/emotion_reviews.db`) while `HF_HOME=/tmp/huggingface` stays ephemeral
  - Production CORS configured via **`FRONTEND_URL=https://vectiq.pages.dev`** (or `CORS_ORIGINS`)

---

## 20. Mobile and Desktop Browser Support

Verified in [frontend/tests/responsiveAudit.test.tsx](frontend/tests/responsiveAudit.test.tsx) and [frontend/public/manifest.webmanifest](frontend/public/manifest.webmanifest):

- **Responsive Breakpoints:** Collapsible mobile navigation drawer on small screens (`< lg`) with `44 × 44px` minimum menu touch targets and Escape/scroll-lock handling; responsive single-column mobile stacking transitioning to multi-column tablet/desktop grid layouts inside a `max-w-7xl` container with `overflow-x-clip`.
- **Interactive Visualization Resilience:** Automatic WebGL capability detection ([webgl.ts](frontend/src/utils/webgl.ts)) gracefully falls back when WebGL contexts are unavailable, and responsive Plotly resizing adapts charts across mobile, tablet, laptop, and wide desktop viewports.
- **PWA Installable Shell:** Configured with `manifest.webmanifest` (`display: "standalone"`, `vectiq-icon.svg`, iOS/Android mobile web-app meta tags) while keeping ML execution strictly online on the backend API rather than attempting broken offline transformer inference.

---

## 21. Screenshots / Demo Gallery

> **Placeholder Notice:** No raster application screenshots (`PNG`/`JPG`/`WebP`) are currently committed in this repository (only vector app/brand icons exist under `frontend/public/`).

To populate this gallery cleanly without broken image links:
1. Create a `docs/screenshots/` directory at the repository root.
2. Save actual captures from [https://vectiq.pages.dev](https://vectiq.pages.dev) (for example: `landing.png`, `semantic-explorer-3d.png`, `vector-steering.png`, `comparison-lab.png`, `evaluation-dashboard.png`, and `human-verification.png`).
3. Reference saved PNG/WebP files from `docs/screenshots/` directly inside Markdown image tags in this section.

---

## 22. Limitations and Future Improvements

### Current Limitations (Verified Against Implementation)
1. **No Neural Vector-to-Text Decoder:** Vector steering transforms embeddings algebraically ($E'$) and surfaces corpus nearest neighbors as geometric proxies; it does not decode an arbitrary 384D point back into newly synthesized English prose.
2. **Local Clause-Based Emotion Rewriting:** Although `EmotionTransformService` checks for `EMOTION_TRANSFORM_API_KEY` / `OPENAI_API_KEY`, the active `transform()` pipeline evaluates locally generated grammatical clause/template candidates and relies on ML classifiers + invariant checks for verification rather than calling an external generative LLM.
3. **Synthetic Corpus & Fixed Concept Axes:** The reference semantic map contains 360 synthetically authored English sentences across 6 domains, and steering supports 3 predefined contrastive axes (`positive_sentiment`, `technical_tone`, `formal_tone`) with GoEmotions collapsing `joy`/`happiness` under `joy`.
4. **2D Slice vs. 3D UMAP & Out-of-Sample Batch Coupling:** The 2D scatter view slices `(x, y)` from the fitted 3D UMAP model rather than fitting a separate 2D projection, and `umap-learn` `transform()` exhibits minor floating variation between isolated single-vector calls and co-batched transforms.
5. **Cold-Start Resource Footprint:** Downloading three HuggingFace transformers requires ~1.1 GB of temporary cache space on cold container boots; constrained environments (`< 2 GB` RAM) should enable `LOW_MEMORY_MODE=true`.

### Future Improvements
- Support user-defined contrastive anchor pairs so researchers can synthesize custom concept axes dynamically.
- Add optional authenticated external LLM integration in `EmotionTransformService` alongside existing ML preservation audits, or dataset upload/persistence workflows.
- Add an explicit open-source `LICENSE` file and committed UI screenshots once finalized.

---

## 23. Contributors

Verified from repository Git commit history:

- **Rakesh N Lamani** — [@rakeshn7](https://github.com/rakeshn7)
- **Jagruti** — [@jagrutit303-hash](https://github.com/jagrutit303-hash)

---

## 24. License

No `LICENSE` file is currently present in this repository. Add an explicit `LICENSE` file at the project root before distributing or accepting external open-source contributions under a specific license.
