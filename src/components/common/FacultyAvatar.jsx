import { useState } from 'react';

export default function FacultyAvatar({
  src,
  alt,
  initials = 'SR',
  gradient = 'from-slate-700 to-slate-900',
  className = '',
  textSizeClass = 'text-xl',
}) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        onError={() => setFailed(true)}
        className={className}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={alt}
      className={`bg-gradient-to-br ${gradient} flex items-center justify-center text-white font-semibold select-none ${className}`}
    >
      <span className={textSizeClass}>{initials}</span>
    </div>
  );
}
