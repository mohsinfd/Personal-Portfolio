export default function DealRoomLoading() {
  return (
    <main aria-busy="true" aria-label="Loading deal room" className="hud-grid min-h-screen">
      <div className="mx-auto grid max-w-7xl animate-pulse gap-5 px-4 py-6">
        <div className="h-36 rounded-lg border border-[#243027] bg-[#101411]" />
        <div className="grid gap-4 xl:grid-cols-[1fr_390px]">
          <div className="grid gap-4">
            <div className="h-64 rounded-lg border border-[#243027] bg-[#101411]" />
            <div className="h-48 rounded-lg border border-[#243027] bg-[#101411]" />
            <div className="h-56 rounded-lg border border-[#243027] bg-[#101411]" />
          </div>
          <div className="h-80 rounded-lg border border-[#243027] bg-[#101411]" />
        </div>
      </div>
    </main>
  );
}
