# AGENTS HANDBOOK
## Mission & Context
- This handbook is for agentic contributors maintaining the Edomex request manager.
- Stack is split into backend Express + SQLite and frontend React + Vite + Tailwind.
- Primary users manage government requests with auth, dashboards, and notifications.
- Backend exposes REST plus WebSocket updates from backend/server.ts.
- Frontend is a SPA rooted at frontend/src/App.tsx with Router powered views.
- No Cursor or Copilot rule files exist, so rely entirely on this guide.
- UI copy stays Spanish while code comments stay concise bilingual neutral.
- Keep builds deterministic; respect package-lock.json files.
- Coordinate backend and frontend changes to prevent schema or API drift.
## Repository Layout
- Root directories: backend/ (Express API) and frontend/ (Vite client).
- backend/server.ts bootstraps Express, HTTP server, ws, and Vite middleware.
- backend/server/db.ts wraps better-sqlite3 plus auto migration + seed logic.
- backend/src/types.ts holds Role, User, RequestItem, HistoryItem definitions.
- backend/edomex_gestion.db is the default local SQLite data file.
- frontend/src/App.tsx includes auth, CRUD UI, charts, and modals.
- frontend/src/config.ts centralizes API_BASE_URL derived from Vite env.
- frontend/src/index.css loads Inter/JetBrains fonts and Tailwind theme tokens.
- frontend/env.example documents GEMINI_API_KEY, APP_URL, and legacy DB vars.
## Toolchain & Runtime
- Use Node.js 20 LTS or newer to match vite, tsx, and ws expectations.
- Backend depends on tsx 4.x for TS execution with ES modules and watch mode.
- Express 5 beta plus cors and ws power HTTP + WebSocket layers.
- better-sqlite3 12.x offers synchronous queries; avoid blocking loops.
- Frontend uses React 19, React Router 7, lucide-react icons, motion, recharts.
- Tailwind CSS 4 with @theme definitions lives entirely in index.css.
- Keep npm as the package manager; package-lock.json is authoritative.
- TypeScript 5.9 drives both sides; backend tsconfig enables allowImportingTsExtensions.
- Optional Mongo hints exist in env.example but current datastore is SQLite.
## Environment & Secrets
- Copy frontend/env.example to frontend/.env and fill GEMINI_API_KEY if needed.
- APP_URL should match the deployed frontend origin for PDF links or OAuth callbacks.
- Backend currently reads no .env file; configure NODE_ENV at process env level.
- GEMINI_API_KEY is only referenced in vite define for process.env.GEMINI_API_KEY.
- API_BASE_URL defaults to http://localhost:3000/api when VITE_API_URL is absent.
- Database path defaults to backend/edomex_gestion.db; ensure write permissions.
- When deploying, copy frontend dist into backend/dist for static serving in production.
- WebSocket URL is derived from window.location, so HTTPS implies WSS automatically.
- Keep secrets out of repo; never commit filled .env files or database dumps.
## Setup Workflow
- Run npm install inside backend/ and frontend/ separately after cloning.
- Ensure better-sqlite3 native module builds; Windows may need Build Tools or prebuilt binaries.
- Launch backend first so frontend API calls and WebSocket upgrades succeed.
- Use npm run dev in each workspace during iterative work.
- Keep terminals separate; backend listens on 3000, frontend on 5173 by default.
- If ports clash, adjust Vite server.port via vite.config.ts while mirroring API_BASE_URL.
- Populate the DB by hitting auth endpoint once; admin/admin123 is auto seeded.
- Clean install before releases: delete node_modules and lockfiles only when necessary.
- Document any manual DB migrations performed so other agents can reproduce them.
## Backend Commands
- cd backend before executing commands described below.
- npm run dev -> tsx watch server.ts with live reload and console logging.
- NODE_ENV=production npm run dev serves prebuilt frontend from backend/dist.
- npx tsx server.ts boots the API once without watch (used in production processes).
- npx tsc --noEmit server.ts checks types for the entry point without compiling.
- npx ts-node --esm path/to/script.ts works for ad-hoc maintenance scripts.
- Use sqlite3 edomex_gestion.db '.tables' for quick schema inspection when needed.
- Restart backend after touching db.ts to ensure table initialization re-runs.
- There is no lint script; rely on TypeScript diagnostics and reviewers.
## Frontend Commands
- cd frontend for these commands.
- npm run dev launches Vite with Tailwind + React Fast Refresh (DISABLE_HMR toggles).
- npm run build runs tsc followed by vite build, producing dist/ output.
- npm run preview serves the built bundle on a temporary server for smoke tests.
- npx vite build --watch is useful for CI pipelines that need incremental outputs.
- npx tsc --noEmit --pretty false ensures types pass without bundling.
- Use npm run dev -- --host 0.0.0.0 when testing on LAN devices.
- After building, copy frontend/dist into backend/dist for Express static hosting.
- Keep dependency additions minimal; verify bundle size impact with npm run build.
## Database & Persistence
- Database lives in backend/edomex_gestion.db and is managed entirely via better-sqlite3.
- db.ts auto creates users, requests, and history tables on startup.
- On first run it seeds an admin account (admin/admin123); change credentials in production.
- Service methods enforce referential integrity manually; history deletes cascade via code.
- Monetary amounts are stored as REAL; format user-facing text with toLocaleString.
- Date strings remain ISO text; backend does not enforce timezone conversions.
- For migrations, modify db.exec block and ensure idempotency.
- Always backup edomex_gestion.db before destructive experiments.
- Consider swapping to Mongo later using env.example template, but update services accordingly.
## API Surface
- POST /api/login expects {username,password} and returns {id,username,role,name}.
- GET /api/users returns all users; POST /api/users creates via dbService.createUser.
- GET /api/requests delivers joined request + user data ordered by created_at DESC.
- POST /api/requests inserts, pushes WebSocket NEW_REQUEST, and adds history row.
- PUT /api/requests/:id updates estatus + observaciones and appends history.
- DELETE /api/requests/:id removes history then the request.
- GET /api/requests/:id/history lists chronological history entries.
- GET /api/stats returns {stats,byDependencia} aggregates for dashboards.
- app.all(/^/api/.*$/) returns JSON 404 payloads for unknown API routes.
## React Architecture
- frontend/src/App.tsx declares Router routes: dashboard, registro, solicitudes, autorizaciones, reportes, admin.
- Authentication state sits in localStorage key edomex_user plus React state.
- Role-based gating controls nav links and page access arrays.
- Pages reuse cn utility combining clsx + tailwind-merge for class dedupe.
- Animations rely on motion/react components and AnimatePresence wrappers.
- Charts use recharts; maintain CHART_COLORS arrays when adding datasets.
- WebSocket notifications stack in component state and optionally use Notification API.
- Forms rely on controlled inputs; keep date strings ISO (yyyy-mm-dd).
- Use hooks near top-level components; avoid nested function component declarations inside loops.
## Styling System
- Tailwind 4 directives run via index.css; no standalone tailwind.config.js is used.
- Use @apply sparingly; prefer utility classes inline for readability.
- Keep palette aligned with COLORS constant in App.tsx (primary #691c32 etc.).
- Typography uses Inter for sans and JetBrains Mono for numeric/mono data.
- Spacing favors rem-based tailwind classes (px-6, py-4, gap-4).
- Components favor rounded-2xl corners, drop shadows, and uppercase labels.
- Keep backgrounds layered (gradients, photos) rather than flat whites when matching existing patterns.
- For responsive layouts, follow existing breakpoints: hidden md/block, grid col configs.
- Maintain accessibility: buttons require focus states, aria labels when icons stand alone.
## TypeScript Practices
- Define shared shapes in frontend/src/types.ts and backend/src/types.ts; keep them in sync.
- Prefer explicit Role unions over loose strings.
- Use type inference for React state when possible but annotate server payloads.
- Avoid any except at API boundaries; convert request bodies before DB writes.
- Use const assertions for color maps and status chips when enumerations are small.
- Backend tsconfig disables strict; add runtime guards (typeof checks) before database ops.
- Keep allowImportingTsExtensions true by retaining .ts suffixes in imports.
- When adding utils, colocate .ts files under backend/src and import relatively.
- Frontend uses ES module syntax with .tsx extensions; keep default exports for page roots.
## Imports & Modules
- Sort imports: React hooks, third-party libs, local components/utilities.
- Use destructured imports for lucide-react icons and recharts primitives.
- Keep CSS imports (index.css) near the bottom of import sections.
- Backend modules should use relative paths with file extensions to satisfy Node ESM.
- Use the vite alias @ when referencing frontend root paths outside src/App.tsx.
- Avoid default export cycles; prefer named exports for helpers like cn if extracted.
- Keep config and constants in dedicated files (config.ts, colors, etc.).
- When importing JSON or assets, rely on Vite's asset pipeline instead of fs reads.
- Remove unused imports promptly to keep bundle lean.
## Error Handling & Observability
- Backend routes reply with status codes (200/400/401/404); keep JSON payloads consistent.
- Wrap DB writes in try/catch and surface user-friendly error messages.
- Use console.error for server-side stack traces; avoid leaking internals to clients.
- Frontend network calls should catch errors and show alerts or inline banners.
- Authorization actions confirm via confirm() before destructive DELETE operations.
- WebSocket handlers should guard JSON.parse with try/catch if message formats evolve.
- When adding logging, prefer structured strings like [Requests] message.
- Keep user notifications concise; avoid alert loops that block UI.
- For background jobs, ensure they clear intervals on component unmount to prevent leaks.
## Testing, QA & Deployment
- There is no dedicated test suite yet; rely on npm run build for regression catches.
- Manual QA flow: npm run dev (backend) + npm run dev (frontend) + walkthrough of login, CRUD, charts.
- Use curl or Thunder Client to hit /api/login and /api/requests for quick smoke tests.
- Single-test workflow: after adding Vitest, run npx vitest run src/path/to/file.test.tsx to execute one spec.
- For backend unit checks, prefer npx tsx tests/foo.spec.ts and mock DB calls.
- Before release, run frontend npm run build and backend npx tsx server.ts under NODE_ENV=production to ensure static serving works.
- Deploy by copying frontend/dist into backend/dist and starting tsx server.ts via a process manager.
- Back up edomex_gestion.db before deployments or schema tweaks.
- Document any manual test cases you execute so subsequent agents can replay them.
