export default function Loading() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-8 w-48 rounded bg-white/10" />
      <div className="h-28 rounded-3xl bg-white/5" />
      <div className="grid gap-3 md:grid-cols-3">
        <div className="h-40 rounded-3xl bg-white/5" />
        <div className="h-40 rounded-3xl bg-white/5" />
        <div className="h-40 rounded-3xl bg-white/5" />
      </div>
    </div>
  );
}
