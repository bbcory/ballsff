/** Sideways row of chips in place of a system dropdown (matches the rest of the app). */
export function ChipPicker<T extends string | number>({
  value,
  options,
  onChange,
  label,
  className = "",
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={`flex min-w-0 gap-1 overflow-x-auto [scrollbar-width:none] ${className}`}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={`h-8 shrink-0 whitespace-nowrap rounded-full px-3 text-[11px] font-bold ${o.value === value ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
