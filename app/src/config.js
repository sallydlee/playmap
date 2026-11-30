// Central settings. Swap the basemap here if its terms change or it needs a key.

// OpenFreeMap serves free vector basemaps with no API key; any MapLibre-compatible style URL works here
export const BASEMAP_STYLE = 'https://tiles.openfreemap.org/styles/positron';

// Approximate center of Detroit.
export const INITIAL_VIEW = { longitude: -83.1, latitude: 42.36, zoom: 10 };

// Files written by data_pipeline/export_web_data.py (see docs/data_contract.md).
export const DATA_FILES = {
  facilities: '/data/facilities.geojson',
  blockGroups: '/data/block_groups.geojson',
  recommendations: '/data/recommendations.json',
  citySummary: '/data/city_summary.json',
};

// The access model's four facility types. Soccer and football share one
// "rectangular_field" type in the model outputs.
export const SPORTS = [
  { id: 'tennis_court', label: 'Tennis' },
  { id: 'basketball_court', label: 'Basketball' },
  { id: 'rectangular_field', label: 'Soccer, Football' },
  { id: 'baseball_diamond', label: 'Baseball' },
];

export const FILTER_CHIPS = [
  { key: 'tennis', label: 'Tennis', sport: 'tennis_court' },
  { key: 'basketball', label: 'Basketball', sport: 'basketball_court' },
  { key: 'soccer', label: 'Soccer', sport: 'rectangular_field' },
  { key: 'football', label: 'Football', sport: 'rectangular_field' },
  { key: 'baseball', label: 'Baseball', sport: 'baseball_diamond' },
];

// A 10-minute walk, the goals document's access threshold. The model defines
// it as 805 m; the export script converts meters to minutes at 80.5 m/min.
export const WALK_THRESHOLD_MIN = 10;

// Access score 0 (no facility types within a 10-minute walk) to 4 (all four).
export const SCORE_COLORS = ['#b2182b', '#ef8a62', '#ab6f96', '#67a9cf', '#2166ac'];
export const MAX_SCORE = SCORE_COLORS.length - 1;

// Facility dots (former mapped #203627, possible color #5740ff')
export const FACILITY_COLORS = { mapped: '#203627', detection: '#E8FF40' };

// Confidence bands come from the detection export. Their cutoffs are
// placeholders until the hand-tagged test set is scored.
export const CONFIDENCE_BANDS = ['high', 'medium', 'low'];

// The access model's four recommendation scenarios (recommendations.json).
export const SCENARIOS = [
  { id: 'full_gap_closure', label: 'Close every gap' },
  { id: 'fixed_annual_budget', label: 'Fixed annual budget' },
  { id: 'youth_first', label: 'Youth first (same budget)' },
  { id: 'balanced_budget', label: 'Balanced (same budget)' },
];
