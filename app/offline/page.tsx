import Link from "next/link";

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-2xl">
          📡
        </div>
        <h1 className="mb-2 text-2xl font-bold text-slate-900">You&apos;re offline</h1>
        <p className="mb-6 text-slate-600">
          VORA-Global can still guide you with cached questions and local urgency checks. Reconnect
          for full voice analysis.
        </p>
        <Link
          href="/"
          className="inline-flex rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700"
        >
          Return to app
        </Link>
      </div>
    </main>
  );
}
