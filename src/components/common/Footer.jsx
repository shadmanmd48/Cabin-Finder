import { useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';

export default function Footer() {
  const [privacyOpen, setPrivacyOpen] = useState(false);

  return (
    <>
      <footer className="mt-auto border-t border-sky-100/80 bg-white/60 backdrop-blur-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-text-secondary">
          <span>SRM Faculty Finder · Campus Cabin Directory</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="hover:text-ink-navy font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
            >
              Privacy &amp; Data Notice
            </button>
          </div>
        </div>
      </footer>

      {privacyOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink-navy/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-sky-100 shadow-2xl p-6">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-sky-100">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary" aria-hidden="true" />
                <h2 id="privacy-modal-title" className="text-base font-semibold text-ink-navy">
                  Privacy &amp; Data Notice
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                aria-label="Close privacy notice"
                className="w-8 h-8 rounded-full bg-sky-50 text-text-secondary hover:bg-sky-100 hover:text-ink-navy flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3 text-xs sm:text-sm text-text-secondary leading-relaxed">
              <p>
                <strong className="text-ink-navy">What we store:</strong> Public faculty campus
                wayfinding details (name, department, building, floor, cabin number, office
                contact) reviewed by an admin before publishing.
              </p>
              <p>
                <strong className="text-ink-navy">Your device:</strong> Saved faculty bookmarks are
                stored only in your browser&apos;s <code className="text-ink-navy">localStorage</code>.
                We do not run ad trackers or sell user data.
              </p>
              <p>
                <strong className="text-ink-navy">Updates or removal:</strong> Faculty members may
                request corrections or removal via their department coordinator or the campus
                repository maintainers.
              </p>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                className="min-h-[40px] px-5 rounded-xl bg-ink-navy text-white text-xs sm:text-sm font-semibold hover:bg-primary transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
