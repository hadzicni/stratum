export default function Home() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col gap-12 px-6 py-12">
      <header>
        <h1 className="text-sm font-medium text-muted-foreground">Stratum</h1>
      </header>
      <main>
        <section aria-labelledby="today-heading" className="space-y-6">
          <h2
            id="today-heading"
            className="text-2xl font-semibold tracking-tight"
          >
            Today
          </h2>
          <p className="border-t pt-6 text-sm text-muted-foreground">
            No tasks for today.
          </p>
        </section>
      </main>
    </div>
  );
}
