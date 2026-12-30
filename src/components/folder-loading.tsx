export default function FolderLoading() {
  return (
    <main className="folder-page" aria-busy="true" aria-label="Loading folder">
      <div className="breadcrumbs-row">
        <div className="skeleton h-5 w-56" />
      </div>
      <div className="folder-grid">
        <section className="player-column">
          <div className="mb-3 flex items-center justify-between gap-4">
            <div className="grid w-full max-w-md gap-2">
              <div className="skeleton h-3 w-20" />
              <div className="skeleton h-6 w-3/4" />
            </div>
            <div className="skeleton h-9 w-20" />
          </div>
          <div className="player-stage grid place-items-center">
            <div className="grid gap-2 text-center">
              <span className="text-sm text-[var(--muted)]">Loading folder from Google Drive…</span>
              <span className="text-xs text-[var(--faint)]">This usually takes a second.</span>
            </div>
          </div>
        </section>
        <aside className="playlist-panel">
          <div className="skeleton mb-4 h-3 w-20" />
          <div className="grid gap-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex items-center gap-3">
                <div className="skeleton h-12 w-20 shrink-0" />
                <div className="grid flex-1 gap-2">
                  <div className="skeleton h-3 w-4/5" />
                  <div className="skeleton h-2.5 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </main>
  );
}
