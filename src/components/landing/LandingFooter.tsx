export function LandingFooter() {
  return (
    <footer className="border-t-[length:var(--border-width)] border-border-color bg-surface">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-6 text-sm text-ink-secondary sm:flex-row sm:items-center sm:justify-between">
        <p>MehnatNama — a worker-maintained record, not a payment service.</p>
        <div className="flex gap-4">
          <a
            href="https://github.com/Shreshtha280407/MehnatNama"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-ink hover:underline"
          >
            Source on GitHub
          </a>
          <span>MIT licence</span>
        </div>
      </div>
    </footer>
  );
}
