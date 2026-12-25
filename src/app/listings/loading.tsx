export default function ListingsLoading() {
  return (
    <main className="hud-grid min-h-screen" aria-busy="true" aria-label="Loading verified marketplace">
      <div className="mx-auto grid max-w-7xl animate-pulse gap-5 px-4 py-6">
        <div className="h-24 border-b border-[#243027]" />
        <div className="h-28 rounded-lg border border-[#243027] bg-[#101411]" />
        {[0, 1, 2].map((item) => (
          <div className="h-44 rounded-lg border border-[#243027] bg-[#101411]" key={item} />
        ))}
      </div>
    </main>
  );
}
