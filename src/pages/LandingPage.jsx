import { Link } from 'react-router-dom';
import Navbar from '../components/common/Navbar';
import HeroSearch from '../components/landing/HeroSearch';
import MarqueeWall from '../components/landing/MarqueeWall';
import { DEPARTMENTS } from '../data/facultyData';

export default function LandingPage() {
  return (
    <div className="min-h-screen landing-gradient text-text-primary flex flex-col overflow-x-hidden">
      <Navbar variant="sky" />

      <main className="flex-1 flex items-center">
        <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-4 pb-12 sm:py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-10 lg:gap-12 items-center">
          {/* Top on Mobile, Right on Laptop: Sliding Marquee Wall */}
          <div className="order-1 lg:order-2 lg:col-span-6 overflow-hidden">
            <MarqueeWall />
          </div>

          {/* Bottom on Mobile, Left on Laptop: Headline, Copy & Pill Search */}
          <div className="order-2 lg:order-1 lg:col-span-6 flex flex-col gap-5 sm:gap-6 items-center text-center lg:items-start lg:text-left">
            <div className="flex flex-col gap-3 sm:gap-4">
              <span className="text-xs sm:text-sm font-semibold tracking-[0.14em] uppercase text-primary">
                SRM Faculty Finder
              </span>
              <h1 className="text-[2.25rem] sm:text-5xl lg:text-[3.25rem] font-bold tracking-tight leading-[1.08] text-text-primary">
                Find any faculty.
                <br />
                Instantly.
              </h1>
              <p className="text-sm sm:text-base lg:text-lg leading-relaxed text-text-secondary max-w-md mx-auto lg:mx-0">
                Know the exact building, floor and cabin before you start walking.
              </p>
            </div>

            <HeroSearch />

            {/* Quick Department Shortcuts */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 pt-1">
              <span className="text-xs text-text-secondary mr-1">Departments:</span>
              {DEPARTMENTS.map((dept) => (
                <Link
                  key={dept}
                  to={`/directory?dept=${dept}`}
                  className="px-3 py-1.5 rounded-lg bg-white/85 border border-sky-200/80 text-xs font-medium text-ink-navy shadow-xs hover:bg-white hover:border-primary/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  {dept}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
