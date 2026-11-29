# PlayMap

Open Court Analytics' PlayMap shows which Detroit neighborhoods 
can reach courts and fields within a 10-minute walk and what closing the gaps 
would cost.

This repo holds the customer-facing app (`app/`) and the script that turns the
team's model results into the app's data files (`data_pipeline/`).


## Run the app

Needs Node 18 or newer.

```bash
cd app
npm install
npm run dev
```

Open the printed URL. To test on your phone, run `npm run dev -- --host` and
open the Network URL on a phone on the same Wi-Fi.

The app currently contains the access and finance model's rerun of 2026-11-22 (v2):
OSM facilities plus the computer vision model's citywide detections (2022
aerial imagery, 1,303 inside city limits, all unreviewed). Access scores and
recommendations count the 363 high and medium confidence detections that are
not already in OSM. All detections are lime dots on the map that can be
switched off; tapping one says whether it is counted.

## Data

The four files in `app/public/data/` follow [docs/data_contract.md](docs/data_contract.md).

```bash
# Point at an access and finance model output folder that counted detections
# (2026-11-22 and later)
python data_pipeline/export_web_data.py --from-model path/to/2026-11-22 --version v2 \
  --label "v1.0 · 2022 aerial imagery"
```

`--from-model` reads `block_groups_access.geojson`, `facilities_used.geojson`,
`recommended_sites.geojson`/`.csv` and the summary CSVs. It stops with a list
of problems if a GEOID, coordinate, or field doesn't match the contract.

## Deploy (Vercel)

1. Import this repo at vercel.com.
2. Set **Root Directory** to `app`. Vercel detects Vite; the defaults
   (`npm run build`, output `dist`) work.
3. Every push to `main` redeploys.

## Stack

React 18 and Vite, MapLibre GL JS through react-map-gl, and an OpenFreeMap
basemap (no API key; set in `app/src/config.js`).
