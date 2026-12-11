import { useState, type FormEvent } from "react";

export default function ProductSearch({
  onSearch,
  isLoading,
}: {
  onSearch: (query: string) => void;
  isLoading: boolean;
}) {
  const [query, setQuery] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length >= 2 && !isLoading) onSearch(trimmed);
  }

  return (
    <form onSubmit={submit} className="rounded-xl border border-slate-300 bg-white p-2 transition-colors focus-within:border-[#355C7D] sm:flex">
      <label htmlFor="product-query" className="sr-only">What product are you looking for?</label>
      <input
        id="product-query"
        name="query"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="e.g. Find me the cheapest iPhone 16 Pro"
        maxLength={200}
        minLength={2}
        required
        className="h-14 w-full bg-transparent px-4 text-base text-slate-900 outline-none placeholder:text-slate-400 sm:flex-1"
      />
      <button
        type="submit"
        disabled={isLoading || query.trim().length < 2}
        className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#172F4D] disabled:cursor-not-allowed disabled:opacity-60 sm:mt-0 sm:w-auto sm:self-center"
      >
        {isLoading ? (
          <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />Researching</>
        ) : (
          <>Find best prices <span aria-hidden="true">→</span></>
        )}
      </button>
    </form>
  );
}