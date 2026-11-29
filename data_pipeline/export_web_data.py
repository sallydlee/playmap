"""Write the four PlayMap web data files described in docs/data_contract.md.

Input:
  --from-model DIR  Real results from the access and finance model's output
                    folder (block_groups_access.geojson, recommended_sites.csv,
                    and the rest, as described in that folder's README.md).

Usage:
  python data_pipeline/export_web_data.py --from-model /path/to/2026-11-22 --version v2 \
      --label "v1.0 · 2022 aerial imagery"
"""

import argparse
import csv
import json
from pathlib import Path

OUT_DIR = Path(__file__).resolve().parent.parent / "app" / "public" / "data"

# Facility types, named as the detection and access models name them.
FACILITY_TYPES = ["tennis_court", "basketball_court", "rectangular_field", "baseball_diamond"]

# The access model defines a 10-minute walk as 805 m along the walking network,
# so walking minutes are meters / 80.5.
WALK_THRESHOLD_MIN = 10
WALK_THRESHOLD_M = 805
METERS_PER_MIN = WALK_THRESHOLD_M / WALK_THRESHOLD_MIN

# Fields every row must carry (see docs/data_contract.md).
BLOCK_GROUP_FIELDS = [
    "geoid", "neighborhood", "council_district", "population", "youth_population",
    "median_income", "pct_youth", "pct_black", "pct_hispanic", "access_score",
    "score_5min", "score_15min", "score_excl_school", "profile",
] + [f"walk_min_{t}" for t in FACILITY_TYPES]
FACILITY_FIELDS = [
    "facility_id", "sport", "source", "on_school_grounds", "counts_for_access",
    "park_name", "confidence",
]
RECOMMENDATION_FIELDS = [
    "scenario", "rank", "site_id", "park_id", "park_name", "geoids", "sport",
    "cost_low", "cost_typical", "cost_high", "maint_annual", "cost_10yr",
    "residents_served", "youth_served", "cost_per_resident", "lon", "lat",
]
SCENARIOS = {"full_gap_closure", "fixed_annual_budget", "youth_first"}

# Generous box around Detroit; a point outside it means a projection mistake.
DETROIT_BOX = (-83.40, 42.20, -82.85, 42.50)

BENCHMARK = {
    "detroit": 139, "top_100_cities": 154,
    "source": "Trust for Public Land, via the team's goals document",
}


def access_score(props):
    """Count of facility types within a 10-minute walk; None if any time is unknown."""
    times = [props[f"walk_min_{t}"] for t in FACILITY_TYPES]
    if any(t is None for t in times):
        return None
    return sum(t <= WALK_THRESHOLD_MIN for t in times)


def _points(geometry):
    """Yield every (lon, lat) in a GeoJSON geometry."""
    def walk(c):
        if isinstance(c[0], (int, float)):
            yield c
        else:
            for x in c:
                yield from walk(x)
    yield from walk(geometry["coordinates"])


def validate(block_groups, facilities, recommendations):
    """Fail loudly if a file breaks the contract, so the app never breaks silently."""
    west, south, east, north = DETROIT_BOX
    geoids = set()
    for name, features in [("block_groups", block_groups["features"]), ("facilities", facilities["features"])]:
        for i, f in enumerate(features):
            for lon, lat in _points(f["geometry"]):
                if not (west <= lon <= east and south <= lat <= north):
                    raise ValueError(f"{name} feature {i} has a point outside Detroit: {lon}, {lat}")

    for name, rows, fields in [
        ("block_groups", [f["properties"] for f in block_groups["features"]], BLOCK_GROUP_FIELDS),
        ("facilities", [f["properties"] for f in facilities["features"]], FACILITY_FIELDS),
        ("recommendations", recommendations, RECOMMENDATION_FIELDS),
    ]:
        for i, row in enumerate(rows):
            missing = [k for k in fields if k not in row]
            if missing:
                raise ValueError(f"{name} row {i} is missing fields: {missing}")
        types = {r["sport"] for r in rows if "sport" in r}
        if not types <= set(FACILITY_TYPES):
            raise ValueError(f"{name} has unknown facility types: {types - set(FACILITY_TYPES)}")

    for p in (f["properties"] for f in block_groups["features"]):
        g = p["geoid"]
        if not (isinstance(g, str) and len(g) == 12 and g.isdigit()):
            raise ValueError(f"block group geoid must be a 12-digit string, got {g!r}")
        if g in geoids:
            raise ValueError(f"duplicate block group geoid {g}")
        geoids.add(g)
        s = p["access_score"]
        if s is not None and not (isinstance(s, int) and 0 <= s <= len(FACILITY_TYPES)):
            raise ValueError(f"block group {g} has access_score {s!r} outside 0 to {len(FACILITY_TYPES)}")

    for r in recommendations:
        if r["scenario"] not in SCENARIOS:
            raise ValueError(f"unknown scenario {r['scenario']!r}")
        unknown = [g for g in r["geoids"] if g not in geoids]
        if unknown:
            raise ValueError(f"recommendation {r['site_id']} serves unknown block groups: {unknown[:3]}")


def write_all(block_groups, facilities, recommendations, summary):
    validate(block_groups, facilities, recommendations)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    files = {
        "block_groups.geojson": block_groups,
        "facilities.geojson": facilities,
        "recommendations.json": recommendations,
        "city_summary.json": summary,
    }
    for name, obj in files.items():
        path = OUT_DIR / name
        path.write_text(json.dumps(obj, separators=(",", ":")))
        print(f"wrote {path.relative_to(OUT_DIR.parent.parent.parent)} ({path.stat().st_size:,} bytes)")


# --------------------------------------------------------------------------
# Access and finance model outputs
# --------------------------------------------------------------------------

def _num(v, as_int=False):
    """CSV and GeoJSON number -> int/float, blank -> None."""
    if v is None or v == "":
        return None
    v = float(v)
    return int(round(v)) if as_int else v


def _round_coords(c, nd=5):
    if isinstance(c[0], (int, float)):
        return [round(c[0], nd), round(c[1], nd)]
    return [_round_coords(x, nd) for x in c]


def _geom(geometry):
    return {"type": geometry["type"], "coordinates": _round_coords(geometry["coordinates"])}


def _read_csv(path):
    with open(path, newline="") as fh:
        return list(csv.DictReader(fh))


def _check_crs(collection, name):
    crs = (collection.get("crs") or {}).get("properties", {}).get("name", "")
    if crs and not crs.endswith(("CRS84", "4326")):
        raise ValueError(f"{name} is in {crs}; the app needs longitude/latitude (EPSG:4326)")


def build_from_model(folder, version, label):
    folder = Path(folder)
    bg_in = json.loads((folder / "block_groups_access.geojson").read_text())
    fac_in = json.loads((folder / "facilities_used.geojson").read_text())
    sites_in = json.loads((folder / "recommended_sites.geojson").read_text())
    for coll, name in [(bg_in, "block_groups_access"), (fac_in, "facilities_used"), (sites_in, "recommended_sites")]:
        _check_crs(coll, name)

    features = []
    for f in bg_in["features"]:
        p = f["properties"]
        out = {
            "geoid": str(p["GEOID"]),
            "neighborhood": None,  # not in the model outputs yet
            "council_district": None,
            "population": _num(p["population"], as_int=True),
            "youth_population": _num(p["youth"], as_int=True),
            "median_income": _num(p["median_income"], as_int=True),
            "pct_youth": _num(p["pct_youth"]),
            "pct_black": _num(p["pct_black"]),
            "pct_hispanic": _num(p["pct_hispanic"]),
            "access_score": _num(p["access_score"], as_int=True),
            "score_5min": _num(p["score_5min"], as_int=True),
            "score_15min": _num(p["score_15min"], as_int=True),
            "score_excl_school": _num(p["score_excl_school"], as_int=True),
            "profile": _num(p["cluster"], as_int=True),
        }
        for t in FACILITY_TYPES:
            m = _num(p[f"dist_{t}_m"])  # blank = no walking route
            out[f"walk_min_{t}"] = None if m is None else round(m / METERS_PER_MIN, 1)
        features.append({"type": "Feature", "geometry": _geom(f["geometry"]), "properties": out})

    facilities = []
    for f in fac_in["features"]:
        p = f["properties"]
        props = {
            "facility_id": p["facility_id"],
            "sport": p["type"],
            "source": {"osm": "osm", "detection": "model"}.get(p["source"], p["source"]),
            "on_school_grounds": None if p.get("on_school_grounds") is None else bool(p["on_school_grounds"]),
            "counts_for_access": bool(p["counts_for_access"]),
            "park_name": None,
            "confidence": _num(p.get("confidence")),
        }
        # Runs that used detections (2026-11-22 on) carry these for detection rows.
        for k in ("confidence_band", "status", "duplicate_of"):
            if p.get(k) is not None:
                props[k] = p[k]
        if p.get("imagery_year") is not None:
            props["imagery_year"] = int(p["imagery_year"])
        facilities.append({"type": "Feature", "geometry": _geom(f["geometry"]), "properties": props})
    used_detections = any(f["properties"]["source"] == "model" for f in facilities)

    # block_groups_served is only in the CSV; join it on scenario + rank.
    served = {(r["scenario"], int(r["rank"])): [g for g in r["block_groups_served"].split(";") if g]
              for r in _read_csv(folder / "recommended_sites.csv")}
    recommendations = []
    for f in sites_in["features"]:
        p = f["properties"]
        lon, lat = f["geometry"]["coordinates"]
        rank = int(p["rank"])
        recommendations.append({
            "scenario": p["scenario"],
            "rank": rank,
            "site_id": f"{p['scenario']}-{rank}",
            "park_id": p["park_id"],
            "park_name": p["park_name"],
            "geoids": served[(p["scenario"], rank)],
            "sport": p["type"],
            "cost_low": _num(p["capital_low"]),
            "cost_typical": _num(p["capital_typical"]),
            "cost_high": _num(p["capital_high"]),
            "maint_annual": _num(p["maint_annual"]),
            "cost_10yr": _num(p["tco10"]),
            "residents_served": _num(p["new_residents"], as_int=True),
            "youth_served": _num(p["new_youth"], as_int=True),
            "cost_per_resident": _num(p["cost_per_new_resident"]),
            "lon": round(lon, 5),
            "lat": round(lat, 5),
        })

    def table(name, int_cols=()):
        rows = _read_csv(folder / name)
        return [{k: (v if k in ("scenario", "type") else _num(v, as_int=k in int_cols)) for k, v in r.items()}
                for r in rows]

    note = "Access and finance model results."
    if used_detections:
        counted = sum(f["properties"]["source"] == "model" and f["properties"]["counts_for_access"] for f in facilities)
        note = (f"Access and finance model results using OSM facilities plus {counted:,} unreviewed computer "
                "vision detections that are not already in OSM (see the model folder's README for which "
                "confidence bands count). Detections that duplicate an OSM facility, or fall below the "
                "cutoff, are shown on the map but not counted.")
    summary = {
        "data_version": version,
        "label": label,
        "note": note,
        "detections_in_scores": used_detections,
        "facility_source": sorted({f["properties"]["source"] for f in facilities}),
        "acs_years": "2019-2023",
        "walk_threshold_m": WALK_THRESHOLD_M,
        "benchmark_spend_per_resident": BENCHMARK,
        "scenarios": table("scenario_summary.csv"),
        "gaps_by_type": table("gap_summary.csv"),
        "profiles": table("cluster_profiles.csv", int_cols=("cluster", "block_groups")),
        "cost_assumptions": table("cost_assumptions.csv"),
    }
    if (folder / "sensitivity_by_confidence.csv").exists():
        summary["sensitivity_by_confidence"] = [
            {k: (v if k == "variant" else _num(v)) for k, v in r.items()}
            for r in _read_csv(folder / "sensitivity_by_confidence.csv")]
    return ({"type": "FeatureCollection", "features": features},
            {"type": "FeatureCollection", "features": facilities}, recommendations, summary)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--from-model", metavar="DIR", required=True, help="access and finance model output folder")
    parser.add_argument("--version", default="v2", choices=["v2", "v3"],
                        help="data_version written to city_summary.json (v2 interim, v3 final)")
    parser.add_argument("--label", default=None, help="badge text in the app header; omit for final data")
    args = parser.parse_args()

    label = args.label
    if label is None and args.version != "v3":
        label = "Preliminary results"
    block_groups, facilities, recommendations, summary = build_from_model(args.from_model, args.version, label)
    write_all(block_groups, facilities, recommendations, summary)


if __name__ == "__main__":
    main()
