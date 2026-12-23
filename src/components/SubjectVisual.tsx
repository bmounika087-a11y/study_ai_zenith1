import { useState } from 'react';
import { Atom, BookOpen, Code2, Compass, Landmark, Sigma } from 'lucide-react';
import type { SubjectDefinition } from '../shared/catalog';

const SUBJECT_ICON_MAP = {
  mathematics: Sigma,
  science: Atom,
  'computer-science': Code2,
  physics: Compass,
  history: Landmark,
  literature: BookOpen,
} as const;

export function SubjectIcon({
  subjectId,
  className = 'w-5 h-5',
}: {
  subjectId: string;
  className?: string;
}) {
  const Icon =
    SUBJECT_ICON_MAP[subjectId as keyof typeof SUBJECT_ICON_MAP] ?? BookOpen;
  return <Icon className={className} />;
}

export function SubjectVisual({
  subject,
  className = 'h-36',
}: {
  subject: SubjectDefinition;
  className?: string;
}) {
  const [imageError, setImageError] = useState(false);

  if (subject.imageUrl && !imageError) {
    return (
      <div className={`relative w-full overflow-hidden bg-slate-900 ${className}`}>
        <img
          src={subject.imageUrl}
          alt={`${subject.name} visual`}
          referrerPolicy="no-referrer"
          onError={() => setImageError(true)}
          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/15 to-transparent" />
      </div>
    );
  }

  return (
    <div
      className={`relative w-full overflow-hidden bg-gradient-to-br ${subject.gradientClass} flex items-center justify-center ${className}`}
    >
      <svg
        className="absolute inset-0 w-full h-full opacity-20"
        viewBox="0 0 400 200"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="320" cy="40" r="110" stroke="white" strokeWidth="1" />
        <circle cx="320" cy="40" r="72" stroke="white" strokeWidth="1" />
        <path d="M0 155 Q 110 80 220 140 T 400 100" stroke="white" strokeWidth="1.2" />
        <path d="M0 185 Q 140 120 260 165 T 400 130" stroke="white" strokeWidth="0.8" />
      </svg>
      <div className="relative z-10 w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/25 flex items-center justify-center text-white">
        <SubjectIcon subjectId={subject.id} className="w-7 h-7" />
      </div>
    </div>
  );
}
