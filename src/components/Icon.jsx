const PATHS = {
  close: 'M6 6l12 12M18 6L6 18',
  swap: 'M4 8h15l-4-4M20 16H5l4 4',
  minus: 'M6 12h12',
  plus: 'M6 12h12M12 6v12',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  down: 'M5 9l7 7 7-7',
  bag: 'M5 8h14v12H5zM9 8V4h6v4',
};

export default function Icon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}
