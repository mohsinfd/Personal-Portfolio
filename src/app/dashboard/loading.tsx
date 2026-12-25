export default function DashboardLoading() {
  return (
    <main aria-busy="true" aria-label="Loading dashboard" className="hud-grid min-h-screen">
      <div className="mx-auto grid max-w-7xl animate-pulse gap-5 px-4 py-6">
        <div className="h-36 rounded-lg border border-[#243027] bg-[#101411]" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((item) => <div className="h-24 rounded-lg border border-[#243027] bg-[#101411]" key={item} />)}
        </div>
        <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
          <div className="h-96 rounded-lg border border-[#243027] bg-[#101411]" />
          <div className="h-64 rounded-lg border border-[#243027] bg-[#101411]" />
        </div>
      </div>
    </main>
  );
}
