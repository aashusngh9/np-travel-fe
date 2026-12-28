import Icon from './Icon';

export default function Stepper({ label, value, min, max, unit, onChange }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={`Fewer: ${label}`}>
        <Icon name="minus" size={18} />
      </button>
      <span aria-live="polite">{unit(value)}</span>
      <button type="button" disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={`More: ${label}`}>
        <Icon name="plus" size={18} />
      </button>
    </div>
  );
}
