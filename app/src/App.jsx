import {FILTER_CHIPS} from './config.js';
import { useEffect, useMemo, useState } from 'react';
import MapView from './components/MapView.jsx';
import SportFilter from './components/SportFilter.jsx';
import Legend from './components/Legend.jsx';
import NeighborhoodPanel from './components/NeighborhoodPanel.jsx';
import FacilityPanel from './components/FacilityPanel.jsx';
import ExportPanel from './components/ExportPanel.jsx';
import ReviewerSignIn from './components/ReviewerSignIn.jsx';
import { loadData } from './lib/data.js';
import { fetchVerdicts, saveVerdict, deleteVerdict } from './lib/verdicts.js';
import { supabase } from './lib/supabase.js';

export default function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [chip, setChip] = useState(null);
  const sport = FILTER_CHIPS.find((c) => c.key === chip)?.sport ?? null;
  const [selectedGeoid, setSelectedGeoid] = useState(null);
  const [selectedFacilityId, setSelectedFacilityId] = useState(null);
  const [showDetections, setShowDetections] = useState(true);
  const [verdicts, setVerdicts] = useState({});
  const [verdictError, setVerdictError] = useState(null);
  const [user, setUser] = useState(null);

  useEffect(() => {
    loadData().then(setData).catch((e) => setError(e.message));
  }, []);

  // Everyone's verdicts, read once when the page opens.
  useEffect(() => {
    fetchVerdicts()
      .then(setVerdicts)
      .catch((e) => setVerdictError(`Could not load reviews: ${e.message}`));
  }, []);

  // Track the signed-in reviewer (null when signed out).
  useEffect(() => {
    if (!supabase) return undefined;
    supabase.auth.getSession().then(({ data: s }) => setUser(s.session?.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  const selectedFeature = useMemo(
    () => data?.blockGroups.features.find((f) => f.properties.geoid === selectedGeoid) ?? null,
    [data, selectedGeoid]
  );
  const selectedFacility = useMemo(
    () => data?.facilities.features.find((f) => f.properties.facility_id === selectedFacilityId) ?? null,
    [data, selectedFacilityId]
  );
    // Copies each saved verdict onto its facility so the map can style it.
  const mapFacilities = useMemo(() => {
    if (!data) return null;
    return {
      ...data.facilities,
      features: data.facilities.features.map((f) => {
        const v = verdicts[f.properties.facility_id];
        return v ? { ...f, properties: { ...f.properties, verdict: v.verdict } } : f;
      }),
    };
  }, [data, verdicts]);
  const hasDetections = useMemo(
    () => data?.facilities.features.some((f) => f.properties.source === 'model') ?? false,
    [data]
  );

  function selectGeoid(geoid) {
    setSelectedFacilityId(null);
    setSelectedGeoid(geoid);
  }
  function selectFacility(id) {
    setSelectedGeoid(null);
    setSelectedFacilityId(id);
  }
  // verdict is 'verified', 'rejected', or null to clear it. The screen
  // updates first; if the save fails, it goes back and shows the error.
  async function setVerdict(facility, verdict) {
    const p = facility.properties;
    const id = p.facility_id;
    const [lon, lat] = facility.geometry.coordinates;
    const previous = verdicts[id];
    const record = verdict && {
      verdict,
      sport: p.sport,
      lat,
      lon,
      confidence: p.confidence ?? null,
      data_version: data.citySummary.data_version ?? null,
      reviewed_by: user?.email ?? null,
      reviewed_at: new Date().toISOString(),
    };
    const put = (value) =>
      setVerdicts((prev) => {
        const next = { ...prev };
        if (value) next[id] = value;
        else delete next[id];
        return next;
      });

    put(record);
    setVerdictError(null);
    try {
      if (record) await saveVerdict(id, record);
      else await deleteVerdict(id);
    } catch (e) {
      put(previous);
      setVerdictError(`Could not save: ${e.message}`);
    }
  }
  function toggleDetections(on) {
    setShowDetections(on);
    if (!on && selectedFacility?.properties.source === 'model') setSelectedFacilityId(null);
  }

  if (error) return <div className="status">Could not load data: {error}</div>;
  if (!data) return <div className="status">Loading PlayMap…</div>;

  const badge = data.citySummary.label;

  return (
    <div className="app">
      <MapView
        blockGroups={data.blockGroups}
        facilities={mapFacilities}
        sport={sport}
        showDetections={showDetections}
        selectedGeoid={selectedGeoid}
        selectedFacilityId={selectedFacilityId}
        onSelect={selectGeoid}
        onSelectFacility={selectFacility}
      />
      <header className="topbar">
        <h1>PlayMap</h1>
        {badge && <span className="badge">{badge}</span>}
        <ReviewerSignIn user={user} />
      </header>
      <section className="sheet" aria-label="Map controls and details">
        <SportFilter chip={chip} onChange={setChip} />
        <Legend
          sport={sport}
          hasDetections={hasDetections}
          showDetections={showDetections}
          onToggleDetections={toggleDetections}
        />
        {selectedFacility ? (
            <FacilityPanel
            facility={selectedFacility}
            verdict={verdicts[selectedFacility.properties.facility_id]?.verdict ?? null}
            reviewedBy={verdicts[selectedFacility.properties.facility_id]?.reviewed_by ?? null}
            user={user}
            verdictError={verdictError}
            onVerdict={(v) => setVerdict(selectedFacility, v)}
            onClose={() => setSelectedFacilityId(null)}
          />
        ) : (
          <NeighborhoodPanel
            feature={selectedFeature}
            recommendations={data.recommendations}
            onClose={() => setSelectedGeoid(null)}
          />
        )}
          <ExportPanel recommendations={data.recommendations}/>
      </section>
    </div>
  );
}
