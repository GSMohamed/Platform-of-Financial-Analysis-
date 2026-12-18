# Finance Analyzer — Architecture

## Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + TypeScript + Vite, ECharts 5, Zustand, React Router 6, custom i18n (ar/en, RTL) |
| API | FastAPI (Python 3.12), Pydantic v2 validation |
| Data | SQLAlchemy 2 ORM — SQLite (dev) / PostgreSQL (production) |
| Auth | JWT (python-jose) + bcrypt, role-based access control |
| Tests | pytest + httpx TestClient (22 tests, seeded fixtures) |
| Infra | Docker Compose (api + web/nginx + postgres), GitHub Actions CI |

## Request flow

```
Browser ──(axios /api/v1)──▶ FastAPI router ──▶ service layer ──▶ SQLAlchemy models ──▶ DB
                │                    │                │
                │                    └── deps: JWT decode + RBAC (require_manager/analyst/any)
                └── errors: AppError {status, code, message} → uniform JSON envelope
```

## Backend map (server/app)

- `api/v1/` — routers: `auth` (login/me/password), `users` (CRUD, manager), `datasets`
  (upload/list/rows/clean/profile/delete), `charts` (CRUD + `/preview` + `/data`),
  `analysis` (paths catalog + runs), `financial` (kpis/statements/variance/forecast),
  `reports` (CRUD), `audit` (manager).
- `services/` — pure business logic:
  - `ingestion.py` CSV/XLSX → rows + column meta
  - `cleaning.py` rule pipeline with decision log
  - `profiling.py` per-column statistics
  - `financial_metrics.py` KPI engine (category sums or explicit mapping)
  - `statements.py` P&L / balance sheet / cash flow
  - `variance.py` budget-vs-actual with favorable/unfavorable classification
  - `forecasting.py` monthly aggregation + linear / moving-average
  - `chart_data.py` aggregation → ECharts-ready data
  - `paths.py` the 4 guided analysis paths
  - `audit_service.py` append-only audit trail
- `core/` — config (pydantic-settings), security (JWT/bcrypt), errors, rate limiting, logging.

## Frontend map (client/src)

- `api/` — typed axios client + endpoint modules.
- `store/auth.ts` — Zustand persisted session.
- `layouts/AppLayout.tsx` — role-aware sidebar; `AuthLayout` for login.
- `components/` — `ChartEditor` (full interactive editor), `ChartCanvas` (ECharts),
  `DataTable` (editable grid), `Stepper` (analysis path progress), `KpiCard`, badges.
- `pages/manager|analyst|employee/` — role-specific experiences, guarded by `RoleGuard`.

## Security model

1. Every endpoint declares its role dependency (`require_manager` / `require_analyst` / `require_any_user`).
2. Ownership checks: non-managers may only touch their own datasets/charts/runs/reports.
3. Employees can compute KPIs **only** on their own datasets; statements/variance/forecast remain analyst+.
4. Rate limiting per client IP; audit log for logins, uploads, cleaning, user changes, chart/report changes.

## Testing strategy

- `tests/conftest.py` boots the full app (lifespan) with SQLite temp DB + seed.
- `test_auth.py` — login, RBAC matrix, password change, audit access.
- `test_datasets.py` — upload, dedup/cleaning, profiling, row edits, cross-tenant denial.
- `test_financial.py` — KPI math, balanced statements, variance classification, forecast trend,
  analysis paths, chart preview, employee scope.
- CI runs backend tests + frontend `tsc` typecheck + `vite build` on every push/PR.
