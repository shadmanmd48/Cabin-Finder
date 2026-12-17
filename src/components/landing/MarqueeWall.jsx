import {
  Building2,
  Code2,
  Cpu,
  Database,
  Globe,
  MapPin,
  Plane,
  ShieldPlus,
  UserRound,
} from 'lucide-react';

function FacultyTile({ initials, name, dept, tone = 'sky' }) {
  const isLight = tone === 'frost';

  const cardClass = isLight
    ? 'bg-gradient-to-br from-white via-sky-50 to-sky-100 border border-white text-ink-navy'
    : tone === 'cobalt'
      ? 'bg-gradient-to-br from-sky-400 via-blue-500 to-blue-600 border border-white/50 text-white'
      : 'bg-gradient-to-br from-sky-300 via-sky-400 to-blue-500 border border-white/55 text-white';

  const avatarWrapClass = isLight
    ? 'bg-sky-100/90 border border-sky-200/80 text-blue-600'
    : 'bg-white/25 border border-white/35 text-white';

  const subTextClass = isLight ? 'text-text-secondary' : 'text-white/90';

  return (
    <div
      className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl ${cardClass} flex flex-col items-center justify-between p-2.5 shrink-0 shadow-[0_10px_26px_-8px_rgba(37,99,235,0.22)]`}
    >
      <div
        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center ${avatarWrapClass}`}
      >
        <UserRound className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <div className="text-center leading-tight w-full">
        <span className="block text-[11px] font-semibold truncate">{name}</span>
        <span className={`block text-[10px] font-medium ${subTextClass}`}>
          {dept} · {initials}
        </span>
      </div>
    </div>
  );
}

function DepartmentTile({ icon: Icon, label, variant = 'light', iconColor = 'text-blue-600' }) {
  const bgClass =
    variant === 'gradient'
      ? 'bg-gradient-to-b from-white to-sky-100 text-ink-navy border border-white'
      : 'bg-white/95 text-ink-navy border border-white';

  return (
    <div
      className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl ${bgClass} flex flex-col items-center justify-center p-2 shrink-0 shadow-[0_10px_24px_-8px_rgba(15,60,150,0.14)]`}
    >
      <Icon className={`w-6 h-6 sm:w-7 sm:h-7 ${iconColor}`} strokeWidth={1.6} aria-hidden="true" />
      <span className="text-[11px] sm:text-xs font-semibold text-ink-navy mt-1.5 tracking-tight">
        {label}
      </span>
    </div>
  );
}

function BuildingPinTile() {
  return (
    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br from-sky-400 via-blue-500 to-blue-600 border border-white/45 flex flex-col items-center justify-center p-2 relative shrink-0 shadow-[0_10px_26px_-8px_rgba(37,99,235,0.32)]">
      <Building2 className="w-6 h-6 sm:w-7 sm:h-7 text-white" strokeWidth={1.6} aria-hidden="true" />
      <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-white/25 border border-white/50 flex items-center justify-center">
        <MapPin className="w-3 h-3 text-white" strokeWidth={2.2} aria-hidden="true" />
      </span>
    </div>
  );
}

function StatTile() {
  return (
    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-b from-white to-sky-50 border border-white flex flex-col items-center justify-center p-2 shrink-0 shadow-[0_10px_24px_-8px_rgba(15,60,150,0.14)]">
      <span className="text-lg sm:text-xl font-bold text-blue-600 tabular-nums">+300</span>
      <span className="text-[11px] sm:text-xs text-text-secondary font-medium">Faculty</span>
    </div>
  );
}

function MarqueeRow({ children, direction = 'left', offsetClass = '' }) {
  const animClass = direction === 'left' ? 'animate-drift-left' : 'animate-drift-right';

  return (
    <div className={`flex w-max gap-3 ${animClass} ${offsetClass}`}>
      <div className="flex gap-3 shrink-0">{children}</div>
      <div className="flex gap-3 shrink-0" aria-hidden="true">
        {children}
      </div>
    </div>
  );
}

export default function MarqueeWall() {
  return (
    <section
      aria-label="SRM departments and faculty showcase"
      className="marquee-wrapper relative w-full overflow-hidden py-3 sm:py-4 wall-mask select-none"
    >
      <div className="flex flex-col gap-3">
        {/* Row 1: Drifts Left */}
        <MarqueeRow direction="left">
          <DepartmentTile icon={ShieldPlus} label="SRM IST" iconColor="text-blue-600" />
          <FacultyTile initials="AK" name="Dr. Anitha K." dept="CINTEL" tone="cobalt" />
          <DepartmentTile icon={Cpu} label="CINTEL" iconColor="text-sky-600" />
          <BuildingPinTile />
          <FacultyTile initials="RS" name="Dr. Ramesh S." dept="CTECH" tone="sky" />
        </MarqueeRow>

        {/* Row 2: Staggered, Drifts Right */}
        <MarqueeRow direction="right" offsetClass="-ml-10 sm:-ml-12">
          <DepartmentTile icon={Code2} label="CTECH" iconColor="text-blue-600" />
          <StatTile />
          <FacultyTile initials="PV" name="Dr. Priya V." dept="DSBS" tone="frost" />
          <DepartmentTile icon={Globe} label="NWC" iconColor="text-sky-600" />
          <FacultyTile initials="DS" name="Dr. Deepa S." dept="NWC" tone="cobalt" />
        </MarqueeRow>

        {/* Row 3: Drifts Left */}
        <MarqueeRow direction="left">
          <DepartmentTile icon={Database} label="DSBS" iconColor="text-blue-600" />
          <FacultyTile initials="TP" name="Tech Park" dept="8th Flr" tone="sky" />
          <DepartmentTile
            icon={Plane}
            label="AERO"
            variant="gradient"
            iconColor="text-sky-600"
          />
          <BuildingPinTile />
          <FacultyTile initials="UB" name="UB Block" dept="4th Flr" tone="frost" />
        </MarqueeRow>
      </div>
    </section>
  );
}
