export default function Loading() {
  return (
    <div role="status" aria-label="Loading page" className="max-w-4xl space-y-6 motion-safe:animate-pulse">
      <div className="h-8 w-56 rounded-full bg-[#dfe1ee]" />
      <div className="h-56 rounded-3xl bg-[#e6e8f3]" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="h-36 rounded-2xl bg-[#e6e8f3]" />
        <div className="h-36 rounded-2xl bg-[#e6e8f3]" />
      </div>
    </div>
  );
}
