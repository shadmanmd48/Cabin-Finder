import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bookmark, ChevronRight, MapPin, Search } from 'lucide-react';
import Navbar from '../components/common/Navbar';
import FacultyAvatar from '../components/common/FacultyAvatar';
import { DEPARTMENTS, FACULTY_LIST } from '../data/facultyData';
import { getSavedIds, toggleSaved } from '../utils/storage';

export default function DirectoryPage() {
  const location = useLocation();
  const searchInputRef = useRef(null);
  const buildingsRef = useRef(null);

  const params = useMemo(() => new URLSearchParams(location.search), [location.search]);

  const [query, setQuery] = useState(() => params.get('q') || '');
  const [activeDept, setActiveDept] = useState(() => {
    const dept = (params.get('dept') || '').toUpperCase();
    return DEPARTMENTS.includes(dept) ? dept : 'ALL';
  });
  const [activeBuilding, setActiveBuilding] = useState(null);
  const [savedOnly, setSavedOnly] = useState(() => location.hash === '#saved');
  const [savedIds, setSavedIds] = useState(() => getSavedIds());

  useEffect(() => {
    const nextQ = params.get('q') || '';
    const nextDept = (params.get('dept') || '').toUpperCase();
    setQuery(nextQ);
    setActiveDept(DEPARTMENTS.includes(nextDept) ? nextDept : 'ALL');
  }, [params]);

  useEffect(() => {
    if (location.hash === '#saved') {
      setSavedOnly(true);
    } else if (location.hash === '#buildings' && buildingsRef.current) {
      setTimeout(() => {
        buildingsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    }
  }, [location.hash]);

  const filteredFaculty = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FACULTY_LIST.filter((faculty) => {
      const matchesDept = activeDept === 'ALL' || faculty.department === activeDept;
      const matchesBuilding = !activeBuilding || faculty.building === activeBuilding;
      const matchesSaved = !savedOnly || savedIds.includes(faculty.id);
      const matchesQuery =
        !q ||
        faculty.name.toLowerCase().includes(q) ||
        faculty.department.toLowerCase().includes(q) ||
        faculty.building.toLowerCase().includes(q) ||
        faculty.cabin.toLowerCase().includes(q);
      return matchesDept && matchesBuilding && matchesSaved && matchesQuery;
    });
  }, [activeDept, activeBuilding, savedOnly, savedIds, query]);

  const hasActiveFilter =
    activeDept !== 'ALL' || activeBuilding !== null || savedOnly || query.trim().length > 0;

  const resetAllFilters = () => {
    setActiveDept('ALL');
    setActiveBuilding(null);
    setSavedOnly(false);
    setQuery('');
  };

  const handleToggleSave = (id) => {
    toggleSaved(id);
    setSavedIds(getSavedIds());
  };

  return (
    <div className="min-h-screen bg-surface text-text-primary flex flex-col">
      <Navbar
        variant="light"
        savedCount={savedIds.length}
        savedActive={savedOnly}
        onDirectoryClick={() => {
          resetAllFilters();
          searchInputRef.current?.focus();
        }}
        onSavedClick={() => setSavedOnly((prev) => !prev)}
        onBuildingsClick={() =>
          buildingsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
      />

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 flex flex-col gap-8">
        {/* Page Header & Search */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-text-primary">
              Faculty directory
            </h1>
            <p className="text-sm text-text-secondary mt-1">
              SRM Institute of Science and Technology
            </p>
          </div>

          <form
            role="search"
            onSubmit={(e) => e.preventDefault()}
            className="w-full md:w-96 flex items-center gap-2 h-12 rounded-xl bg-card-white border border-border pl-4 pr-1.5 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 transition-[border-color,box-shadow]"
          >
            <Search className="w-[18px] h-[18px] text-text-secondary shrink-0" aria-hidden="true" />
            <label htmlFor="faculty-search" className="sr-only">
              Search faculty, department, or cabin
            </label>
            <input
              ref={searchInputRef}
              id="faculty-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name, department, or cabin"
              className="w-full border-0 bg-transparent p-0 text-sm text-text-primary placeholder:text-text-secondary focus:outline-none focus:ring-0"
            />
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="min-h-[36px] px-2.5 rounded-lg bg-surface-muted text-text-secondary hover:text-text-primary text-xs font-medium transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                Clear
              </button>
            )}
          </form>
        </section>

        {/* Department Filter Chips */}
        <section aria-label="Browse by department" className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium text-text-secondary">Department</h2>
            <span className="text-sm text-text-secondary tabular-nums">
              {filteredFaculty.length} {savedOnly ? 'saved' : 'faculty'}
            </span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {['ALL', ...DEPARTMENTS].map((dept) => {
              const active = activeDept === dept;
              return (
                <button
                  key={dept}
                  type="button"
                  onClick={() => setActiveDept(dept)}
                  className={`min-h-[40px] px-4 rounded-xl text-sm font-medium shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                    active
                      ? 'bg-ink-navy text-white'
                      : 'bg-card-white text-text-secondary border border-border hover:text-text-primary'
                  }`}
                >
                  {dept === 'ALL' ? 'All' : dept}
                </button>
              );
            })}
          </div>
        </section>

        {/* Faculty Grid */}
        <section aria-label="Faculty cabins">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filteredFaculty.map((faculty) => {
              const saved = savedIds.includes(faculty.id);
              return (
                <article
                  key={faculty.id}
                  className="h-[368px] rounded-2xl relative overflow-hidden bg-ink-navy border border-border"
                >
                  <FacultyAvatar
                    src={faculty.photo}
                    alt={faculty.name}
                    initials={faculty.initials}
                    gradient={faculty.avatarGradient}
                    className="w-full h-full object-cover object-top"
                    textSizeClass="text-5xl -mt-12 opacity-90"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink-navy via-ink-navy/45 to-transparent" />

                  <button
                    type="button"
                    onClick={() => handleToggleSave(faculty.id)}
                    aria-label={`Save ${faculty.name}`}
                    aria-pressed={saved}
                    className={`absolute top-3 right-3 w-11 h-11 rounded-xl border flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber ${
                      saved
                        ? 'bg-amber text-ink-navy border-amber'
                        : 'bg-ink-navy/60 border-white/20 text-white hover:bg-ink-navy/80'
                    }`}
                  >
                    <Bookmark
                      className="w-[18px] h-[18px]"
                      fill={saved ? 'currentColor' : 'none'}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </button>

                  <div className="absolute inset-x-0 bottom-0 p-4 flex flex-col gap-3">
                    <div className="flex flex-col gap-1.5">
                      <div className="inline-flex items-center gap-1.5 rounded-lg bg-amber-tint text-amber-text px-2.5 py-1 w-fit text-xs font-medium tabular-nums">
                        <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {faculty.building} · {faculty.floor} · {faculty.cabin}
                        </span>
                      </div>
                      <h3 className="text-xl font-semibold text-white leading-tight">
                        {faculty.name}
                      </h3>
                      <p className="text-xs text-white/80">
                        {faculty.designation} · {faculty.department}
                      </p>
                    </div>

                    <Link
                      to={`/faculty/${faculty.id}`}
                      className="w-full min-h-[44px] rounded-xl bg-white/15 border border-white/20 pl-4 pr-1.5 flex items-center justify-between text-white text-sm font-medium hover:bg-white/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber"
                    >
                      <span>View cabin</span>
                      <span className="w-8 h-8 rounded-lg bg-white text-ink-navy flex items-center justify-center shrink-0">
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </span>
                    </Link>
                  </div>
                </article>
              );
            })}

            {filteredFaculty.length === 0 && (
              <div className="sm:col-span-2 lg:col-span-4 rounded-2xl bg-card-white border border-border p-10 flex flex-col items-center justify-center text-center gap-4">
                <p className="text-sm text-text-secondary">
                  {savedOnly
                    ? 'No saved faculty yet. Select the bookmark icon on any card.'
                    : 'No matching faculty found'}
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="min-h-[44px] rounded-xl bg-ink-navy text-white px-5 text-sm font-medium hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Show all faculty
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Campus Buildings Filter Strip */}
        <section
          ref={buildingsRef}
          id="buildings"
          aria-label="Browse by building"
          className="flex flex-col gap-3 pt-2"
        >
          <h2 className="text-sm font-medium text-text-secondary">Browse by building</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {FACULTY_LIST.map((item) => {
              const active = activeBuilding === item.building;
              return (
                <button
                  key={item.building}
                  type="button"
                  onClick={() =>
                    setActiveBuilding((prev) => (prev === item.building ? null : item.building))
                  }
                  className={`text-left rounded-xl border p-4 flex flex-col gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    active
                      ? 'bg-amber-tint border-amber-border'
                      : 'bg-card-white border-border hover:border-primary'
                  }`}
                >
                  <span className="text-sm font-semibold text-text-primary">{item.building}</span>
                  <span className="text-xs text-text-secondary tabular-nums">
                    {item.floor} · {item.cabin}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
