import { SPORTS } from '../config.js';

const SOURCE_TEXT = {
  osm: 'Mapped in OpenStreetMap',
  model: 'Spotted by the computer vision model in aerial photos',
  both: 'Mapped in OpenStreetMap and spotted by the model',
};

// Why a facility is or is not in the access scores. duplicate_of is set when a
// detection is a facility already mapped in OSM, which is counted instead.
function countedText(p, verdict) {
  if (p.counts_for_access && verdict === 'rejected') return 'Yes, until the model is rerun';
  if (p.counts_for_access) return 'Yes';
  if (p.duplicate_of) return 'Yes, as the mapped facility';
  if (p.source === 'model' && p.confidence_band === 'low') return 'No, low confidence';
  return 'Not yet';
}

// A verdict saved in this browser wins over the status in the data file.
// A shared verdict wins over the status in the data file.
function reviewText(p, verdict, reviewedBy) {
  // Shows the part of the email before the @ to keep the row short.
  const by = reviewedBy ? ` by ${reviewedBy.split('@')[0]}` : '';
  if (verdict === 'verified') return `Yes, confirmed${by}`;
  if (verdict === 'rejected') return `Yes, rejected${by}`;
  if (p.status === 'verified') return 'Yes, confirmed';
  if (p.status === 'rejected') return 'Yes, rejected';
  return 'Not yet';
}

export default function FacilityPanel({ facility, verdict, reviewedBy, user, verdictError, onVerdict, onClose }) {
  const p = facility.properties;
  const label = SPORTS.find((s) => s.id === p.sport)?.label ?? p.sport;
  const isDetection = p.source === 'model';

  return (
    <div className="panel-body">
      <div className="panel-header">
        <div>
          <h2>{label}</h2>
          <p className="sub">{p.park_name ?? SOURCE_TEXT[p.source] ?? p.source}</p>
        </div>
        <button className="close" onClick={onClose} aria-label="Close">×</button>
      </div>
      <dl className="stats">
        {isDetection && (
          <>
            <dt>Model confidence</dt>
            <dd>{p.confidence_band ?? 'n/a'}</dd>
            <dt>Aerial photo</dt>
            <dd>{p.imagery_year ?? 'n/a'}</dd>
            <dt>Checked by a person</dt>
            <dd>{reviewText(p, verdict, reviewedBy)}</dd>
          </>
        )}
        {!isDetection && (
          <>
            <dt>On school grounds</dt>
            <dd>{p.on_school_grounds == null ? 'n/a' : p.on_school_grounds ? 'Yes' : 'No'}</dd>
          </>
        )}
        <dt>Counted in access scores</dt>
        <dd>{countedText(p, verdict)}</dd>
      </dl>
        {isDetection && (
        <div className="verdict">
          <h3>Review</h3>
          {user && (
            <div className="verdict-buttons" role="group" aria-label="Review this detection">
              <button
                className={verdict === 'verified' ? 'btn active' : 'btn'}
                aria-pressed={verdict === 'verified'}
                onClick={() => onVerdict(verdict === 'verified' ? null : 'verified')}
              >
                Verified
              </button>
              <button
                className={verdict === 'rejected' ? 'btn reject active' : 'btn reject'}
                aria-pressed={verdict === 'rejected'}
                onClick={() => onVerdict(verdict === 'rejected' ? null : 'rejected')}
              >
                Rejected
              </button>
            </div>
          )}
          {verdictError && <p className="sub error">{verdictError}</p>}
          {!user && <p className="sub" style={{ color: '#b2182b' }}>Sign in to review.</p>}
        </div>
      )}
      {isDetection && (
        <p className="note">
          This is the model's guess from above. It may be wrong, and it does not tell us whether the
          public can use the facility. Confidence bands are provisional.
        </p>
      )}
    </div>
  );
}
