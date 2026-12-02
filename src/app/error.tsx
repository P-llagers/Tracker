"use client";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <div className="card space-y-3 p-6">
        <h1 className="text-lg font-bold">Something went wrong</h1>
        <p className="text-sm text-muted">
          {process.env.NODE_ENV === "development"
            ? error.message
            : "The page couldn't load. If this keeps happening, check the server logs (Vercel → Logs)."}
        </p>
        {error.digest ? <p className="text-xs text-muted">Error ID: {error.digest}</p> : null}
        <button className="btn btn-primary" onClick={reset}>
          Try again
        </button>
      </div>
    </main>
  );
}
