export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) {
    return <div className="h-9 w-20 rounded-md border border-stone-800 bg-stone-950" />;
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  return (
    <div className="flex h-9 w-24 items-end gap-1">
      {values.map((value, index) => (
        <span
          key={`${value}-${index}`}
          className="w-full rounded-sm bg-emerald-300/70"
          style={{ height: `${25 + ((value - min) / range) * 75}%` }}
        />
      ))}
    </div>
  );
}
