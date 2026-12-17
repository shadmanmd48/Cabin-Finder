import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export default function HeroSearch() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/directory?q=${encodeURIComponent(trimmed)}` : '/directory');
  };

  return (
    <div className="w-full max-w-md mx-auto lg:mx-0">
      <form
        onSubmit={handleSubmit}
        role="search"
        className="flex items-center justify-between gap-2 w-full rounded-full bg-white p-1.5 pl-5 sm:pl-6 shadow-[0_14px_38px_-10px_rgba(15,60,150,0.2)] border border-sky-200/80 focus-within:ring-2 focus-within:ring-primary/60 transition-shadow"
      >
        <label htmlFor="hero-search-input" className="sr-only">
          Search by name, department, or building
        </label>
        <input
          id="hero-search-input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find now"
          className="w-full min-w-0 bg-transparent border-0 p-0 text-sm sm:text-base font-medium text-ink-navy placeholder:text-ink-navy/85 focus:outline-none focus:ring-0"
        />
        <button
          type="submit"
          aria-label="Find faculty cabin"
          className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-ink-navy text-white flex items-center justify-center shrink-0 hover:bg-primary active:scale-95 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          <ArrowRight className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
        </button>
      </form>

      <p className="text-xs sm:text-sm text-text-primary/70 mt-3 text-center lg:text-left">
        Search by name, department or building
      </p>
    </div>
  );
}
