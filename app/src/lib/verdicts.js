import { supabase } from './supabase.js';

// Reviewers' verdicts on model detections, shared through the Supabase table
// detection_verdicts (one row per detection; the latest verdict wins).
const TABLE = 'detection_verdicts';

// Supabase returns at most 1,000 rows per request by default, and there are
// more detections than that, so read in pages.
const PAGE = 1000;

// Returns { [facility_id]: { verdict, sport, lat, lon, ... } }.
export async function fetchVerdicts() {
  if (!supabase) return {};
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from(TABLE)
      .select('*')
      .order('facility_id')
      .range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) break;
  }
  return Object.fromEntries(rows.map(({ facility_id, ...rest }) => [facility_id, rest]));
}

export async function saveVerdict(facilityId, record) {
  const { error } = await supabase.from(TABLE).upsert({ facility_id: facilityId, ...record });
  if (error) throw error;
}

export async function deleteVerdict(facilityId) {
  const { error } = await supabase.from(TABLE).delete().eq('facility_id', facilityId);
  if (error) throw error;
}