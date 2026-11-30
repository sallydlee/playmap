import {FILTER_CHIPS} from './config.js';
import { useEffect, useMemo, useState } from 'react';
import MapView from './components/MapView.jsx';
import SportFilter from './components/SportFilter.jsx';
import Legend from './components/Legend.jsx';
import NeighborhoodPanel from './components/NeighborhoodPanel.jsx';
import FacilityPanel from './components/FacilityPanel.jsx';
import ExportPanel from './components/ExportPanel.jsx';
import { loadData } from './lib/data.js';

export default function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [chip, setChip] = useState(null);
  const sport = FILTER_CHIPS.find((c) => c.key === chip)?.sport ?? null;
  const [selectedGeoid, setSelectedGeoid] = useState(null);
  const [selectedFacilityId, setSelectedFacilityId] = useState(null);
  const [showDetections, setShowDetections] = useState(true);

  useEffect(() => {
    loadData().then(setData).catch((e) => setError(e.message));
  }, []);

  const selectedFeature = useMemo(
    () => data?.blockGroups.features.find((f) => f.properties.geoid === selectedGeoid) ?? null,
    [data, selectedGeoid]
  );
  const selectedFacility = useMemo(
    () => data?.facilities.features.find((f) => f.properties.facility_id === selectedFacilityId) ?? null,
    [data, selectedFacilityId]
  );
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
        facilities={data.facilities}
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
          <FacilityPanel facility={selectedFacility} onClose={() => setSelectedFacilityId(null)} />
        ) : (
          <NeighborhoodPanel
            feature={selectedFeature}
            recommendations={data.recommendations}
            onClose={() => setSelectedGeoid(null)}
          />
        )}
        <ExportPanel recommendations={data.recommendations} />
      </section>
    </div>
  );
}
