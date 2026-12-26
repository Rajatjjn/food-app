export default function Loading() {
  return (
    <div className="min-h-[55vh] flex flex-col items-center justify-center gap-3 px-4">
      <div className="w-10 h-10 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
      <p className="text-xs font-medium text-stone-500">Loading...</p>
    </div>
  );
}
