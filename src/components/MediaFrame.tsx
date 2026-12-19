import { useState } from 'react';
import { BookOpen } from 'lucide-react';

interface MediaFrameProps {
  src: string;
  alt: string;
  className?: string;
  aspectClass?: string;
}

export function MediaFrame({ src, alt, className = '', aspectClass = 'aspect-[16/9]' }: MediaFrameProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`relative ${aspectClass} w-full overflow-hidden rounded-xl bg-gradient-to-br from-slate-100 via-teal-50/60 to-slate-200 dark:from-slate-800 dark:via-teal-950/40 dark:to-slate-900 flex items-center justify-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400 px-4 text-center">
          <BookOpen className="w-7 h-7 opacity-70" />
          <span className="text-xs font-medium line-clamp-1">{alt}</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative ${aspectClass} w-full overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800 ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-300"
      />
    </div>
  );
}
