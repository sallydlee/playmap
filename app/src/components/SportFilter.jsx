import { FILTER_CHIPS } from '../config.js';

export default function SportFilter({ chip, onChange }) {
  return (
    <div className="chips" role="group" aria-label="Filter by sport">
      <button className={!chip ? 'chip active' : 'chip'} onClick={() => onChange(null)}>
        All sports
      </button>
      {FILTER_CHIPS.map((c) => (
  <button key={c.key} className={chip === c.key ? 'chip active' : 'chip'} onClick={() => onChange(c.key)}>
    {c.label}
  </button>
))}
    </div>
  );
}
