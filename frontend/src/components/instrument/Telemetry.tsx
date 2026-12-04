export function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-whisper">
      {children}
    </p>
  );
}

export function Telemetry({
  label,
  value,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <SectionLabel>{label}</SectionLabel>
      <p className="mt-1 font-display text-[19px] font-semibold tabular-nums leading-none text-white">
        {value}
      </p>
      {hint ? <p className="mt-1 text-[10.5px] text-slate-500">{hint}</p> : null}
    </div>
  );
}
