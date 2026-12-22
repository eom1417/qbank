import './chips.css';

interface ChipOption<T extends string | number> {
  value: T;
  label: string;
  count?: number | undefined;
}

interface ChipsProps<T extends string | number> {
  label: string;
  options: readonly ChipOption<T>[];
  selected: readonly T[];
  onChange(next: T[]): void;
}

/** Several independent picks (edition years, systems); none picked means "all". */
export function Chips<T extends string | number>(props: ChipsProps<T>) {
  const toggle = (value: T) =>
    props.onChange(
      props.selected.includes(value)
        ? props.selected.filter((v) => v !== value)
        : [...props.selected, value],
    );
  return (
    <div className="x-chips" role="group" aria-label={props.label}>
      {props.options.map((o) => (
        <button
          key={o.value}
          type="button"
          className="x-chip"
          aria-pressed={props.selected.includes(o.value)}
          onClick={() => toggle(o.value)}
        >
          {o.label}
          {o.count !== undefined && <span className="x-chip-count x-tnum">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}
