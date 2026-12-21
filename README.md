# Is Hawker Open?

A small Node.js + Express project written in TypeScript for searching Singapore hawker centres and checking whether a centre is **open** or **closed for cleaning/repairs**. It exposes a JSON API and includes a vanilla web page for browsing the results.

Data source: [Dates of Hawker Centres Closure (NEA)](https://data.gov.sg/datasets/d_bda4baa634dd1cc7a6c7cad5f19e2d68/view) on data.gov.sg.

---

## Features

- **Search** by hawker centre name or address
- **Open/closed status** with the current closure period and a full list of closure dates
- **Pagination** with a configurable page size
- **Near me** — uses the browser's geolocation to show the nearest centres, with distance and Google Maps directions
- **Caching** — the dataset is cached in memory for 12 hours instead of refetched per request
- **TypeScript end to end**, with typed request/response layers and a Vitest + Supertest test suite

---

## Requirements

- Node.js 20 or newer
- npm

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Create your local environment file
cp .env.example .env

# 3. Start the dev server (auto-restarts with tsx)
npm run dev
```

The app starts at `http://localhost:3000`. Open that URL in your browser for the web page, or use the API directly.

---

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Run `src/server.ts` with `tsx watch` |
| `npm run typecheck` | Type-check `src/` and `tests/` without emitting files |
| `npm run build` | Compile `src/` to `dist/` with `tsc` |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm start` | Run the compiled app from `dist/server.js` |
| `cp .env.example .env` | Create your local config file |
| `curl http://localhost:3000/health` | Check that the server is running |

### Try the web page

Open [http://localhost:3000](http://localhost:3000) and:

- Type a name or location to search (requests are debounced, and in-flight requests are cancelled when you type again)
- Page through results with Previous/Next
- Click **Near me** to allow location access and see the closest centres within 2 km, sorted by distance

Each card shows an **Open** or **Closed** badge, the current closure period if applicable, a collapsible list of all closure dates, and — for nearby results — the distance and a directions link.

### Try the API

```bash
# By name
curl "http://localhost:3000/api/hawkers?q=adam"

# By address
curl "http://localhost:3000/api/hawkers?q=amoy"

# First page of all centres (5 per page by default)
curl "http://localhost:3000/api/hawkers"

# Second page
curl "http://localhost:3000/api/hawkers?page=2&limit=5"

# Five nearest centres within 2 km of a point
curl "http://localhost:3000/api/hawkers?lat=1.280550957&lng=103.8444595&radius=2&limit=5"
```

---

## API

### `GET /api/hawkers`

| Param | Default | Notes |
| --- | --- | --- |
| `q` | `""` | Matches name or address, max 100 characters |
| `page` | `1` | 1-based page number |
| `limit` | `5` | Between 1 and 100 |
| `lat` / `lng` | — | Must be sent together. Filters by `radius` and sorts by distance |
| `radius` | `2` | Kilometres, greater than 0 and at most 50. Only used with `lat`/`lng` |

Invalid values return `400` with a JSON `{ "error": "..." }` body.

```json
{
  "query": "adam",
  "count": 1,
  "pagination": {
    "page": 1,
    "limit": 5,
    "total": 1,
    "totalPages": 1,
    "hasNext": false,
    "hasPrev": false
  },
  "data": [
    {
      "id": 1,
      "name": "Adam Road Food Centre",
      "address": "2, Adam Road, Singapore 289876",
      "datasetStatus": "Existing",
      "latitude": 1.324131966,
      "longitude": 103.8141632,
      "distanceKm": 0,
      "isOpen": false,
      "currentClosure": {
        "label": "Q4 cleaning",
        "start": "2026-12-07",
        "end": "2026-12-08",
        "remarks": "nil"
      },
      "closures": [
        {
          "label": "Q1 cleaning",
          "start": "2026-03-30",
          "end": "2026-03-31",
          "remarks": "nil"
        }
      ]
    }
  ]
}
```

Notes:

- `count` is the number of items on **this page**; `pagination.total` is the number of all matches.
- `isOpen` is `false` when today falls inside any closure period.
- `distanceKm` is only present when `lat` and `lng` were supplied.
- A page past the end returns `200` with an empty `data` array and correct metadata.

### `GET /health`

```json
{ "status": "ok" }
```

---

## How it works

1. `src/utils/dataFetch.ts` fetches the full dataset from data.gov.sg (up to 1000 rows) and caches it.
2. `src/services/hawker.service.ts` filters by `q` against the centre name and address.
3. If `lat`/`lng` are provided, it computes the distance to each centre with the Haversine formula, drops anything beyond `radius`, and sorts nearest-first.
4. It slices the requested page.
5. Each row is mapped to a clean `HawkerCentre`, normalizing dates and evaluating open/closed status in Singapore time (`Asia/Singapore`).

Because the dataset is cached, filtering, distance calculation, and pagination all happen locally. A data.gov.sg request is only made on a cache miss.

---

## Caching

`src/utils/dataFetch.ts` caches the raw dataset with [node-cache](https://www.npmjs.com/package/node-cache):

- Key: `hawker-dataset`
- TTL: 43,200 seconds (12 hours), checked every 10 minutes
- Only the raw rows are cached — not the mapped `HawkerCentre` objects

The NEA schedule is published once a year, so a long TTL is safe: one upstream request per instance covers roughly a day of traffic. The trade-off is that a dataset correction from data.gov.sg can take up to 12 hours to appear on a warm instance. During the yearly dataset rollover, update `HAWKER_DATASET_ID` and restart (or wait for a cold start) rather than relying on the TTL to expire.

That last point matters. `isOpen` and `currentClosure` depend on today's date in Singapore, so mapping happens on every request. Caching mapped results would freeze the open/closed status at whatever it was when the cache was filled.

`clearCache()` is exported for tests, so each test starts with an empty cache instead of reusing the previous fixture.

---

## Frontend

The frontend in `public/` is plain HTML, CSS, and JavaScript — no build step or framework.

- Search requests are debounced by 350 ms.
- An `AbortController` cancels the previous request so a slow response cannot overwrite newer results.
- Typing a new search clears the nearby filter; Previous/Next keeps it.
- Geolocation failures (denied, unavailable, timed out) each show a specific message.
- The nearby radius is controlled by `NEARBY_RADIUS_KM` at the top of `public/app.js`.

**Geolocation requires a secure context.** `navigator.geolocation` works on `localhost` and any HTTPS deployment, but is blocked over plain HTTP.

---

## Testing

Tests use [Vitest](https://vitest.dev/) and [Supertest](https://github.com/ladjs/supertest). No live network calls are made: the data.gov.sg response is mocked with `fetch` stubs.

```bash
npm test           # run once
npm run test:watch # re-run on file changes
```

What is covered:

- `tests/date.test.ts` — dataset date parsing, impossible dates, ISO conversion, and the Singapore midnight boundary
- `tests/geo.test.ts` — Haversine distance, symmetry, and known Singapore coordinates
- `tests/hawker.service.test.ts` — open/closed mapping, closure periods, filtering, pagination, nearby sorting, radius filtering, and upstream failures
- `tests/api.test.ts` — route responses, query/pagination/geo validation, cache isolation, `/health`, and 404 handling

Time-dependent tests use `vi.useFakeTimers({ toFake: ["Date"] })` and `vi.setSystemTime(...)`, so they stay stable regardless of when they run.

---

## Project structure

```
.
├── src/
│   ├── server.ts                     # Starts the HTTP server
│   ├── app.ts                        # Express app, middleware, typed error handler
│   ├── routes/
│   │   └── hawker.routes.ts          # URL -> controller mapping
│   ├── controllers/
│   │   └── hawker.controller.ts      # Typed request/response handling and validation
│   ├── services/
│   │   └── hawker.service.ts         # Filtering, distance sorting, pagination, mapping
│   ├── types/
│   │   └── hawker.ts                 # HawkerRecord, HawkerCentre, responses
│   └── utils/
│       ├── dataFetch.ts              # Cached data.gov.sg fetch
│       ├── date.ts                   # Dataset date parsing helpers
│       ├── geo.ts                    # Haversine distance
│       └── httpError.ts              # HttpError with a status code
├── public/                           # Static frontend (no build step)
│   ├── index.html                    # Search page with Near me control
│   ├── styles.css                    # Card layout, badges, pagination
│   ├── app.js                        # Fetches the API and renders results
│   └── types.js                      # JSDoc types for editor hints
├── tests/
│   ├── api.test.ts                   # Route-level tests with Supertest
│   ├── date.test.ts                  # Date parsing and timezone tests
│   ├── geo.test.ts                   # Distance calculations
│   ├── hawker.service.test.ts        # Status logic with a mocked data source
│   └── fixtures/
│       └── hawkerRecord.ts           # Reusable fake dataset row
├── tsconfig.json
├── tsconfig.test.json                # Type-checks src/ and tests/
├── vitest.config.ts
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## TypeScript notes (worth learning from this setup)

- **`strict: true`** is on. Keep it on — it is the best way to learn types.
- **NodeNext imports use `.js`**: because the project compiles to ESM, relative imports are written as `../utils/date.js` even though the source file is `date.ts`. `tsc` and `tsx` both resolve this correctly.
- **Types live in `src/types/hawker.ts`**: `HawkerRecord` models the raw dataset row, while `HawkerCentre` models your clean API output. Keeping them separate is a common real-world pattern.
- **`Exclude<keyof HawkerRecord, "_id">`** in `hawker.service.ts` narrows the closure field names to string fields, so `record[slot.start]` is typed as `string` instead of `string | number`.
- **`HttpError`** carries an HTTP status code so controllers can just call `next(error)` and the central error handler decides the response.
- **`npm run typecheck`** is separate from `npm run build` so you can check types quickly without emitting `dist/`. It also runs `tsconfig.test.json`, which type-checks the tests.

---

## Deployment

The app is a standard Node.js/Express server, so any host that can run `npm run build` and `npm start` works.

If you deploy the API as serverless functions (for example on Vercel):

- **Use HTTPS.** Geolocation is only available in a secure context, so "Near me" works on `localhost` and HTTPS deployments, but not over plain HTTP.
- **The cache is per instance.** `node-cache` lives in process memory, so cold starts and extra instances each build their own cache. It still avoids upstream calls on warm instances; use a shared store such as Redis if you need a guaranteed cache.

Set `HAWKER_DATASET_ID` in the host's environment variables rather than committing a `.env` file.

---

## Notes

- The dataset ID in `.env.example` points to the **2026** closure schedule. NEA publishes a new dataset each year; update `HAWKER_DATASET_ID` when the next year's data is released: [search for the latest closure dataset]

- The free data.gov.sg API is rate-limited. The in-memory cache reduces the number of requests, but you may still see `429` responses under heavy traffic.
- Raw dates look like `7/12/2026` (day/month/year); the API normalizes them to `YYYY-MM-DD`.
- "Today" is evaluated in Singapore time (`Asia/Singapore`), so open/closed results stay correct regardless of where the server is deployed.
- **"Open" means no scheduled cleaning or repair closure.** The dataset does not contain daily opening hours, so a centre marked open may still be closed for the day (for example, a stall-level rest day).

---

