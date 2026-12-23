import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  Check,
  ChevronDown,
  Globe,
  Menu,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AVATAR_PRESETS,
  LANGUAGE_OPTIONS,
  MASCOT_IMAGE_URL,
  type AppLanguage,
  type SubjectDefinition,
} from '../shared/catalog';
import type { NavSection } from './DashboardView';

export interface TopNavSearchItem {
  id: string;
  label: string;
  group: string;
  section: NavSection;
  topic?: string;
  subjectId?: string;
}

export interface TopNavNotification {
  id: string;
  title: string;
  detail: string;
  section: NavSection;
  topic?: string;
  tone: 'info' | 'warning' | 'goal';
}

interface TopNavBarProps {
  onOpenMobileMenu: () => void;
  currentGroupLabel: string;
  currentPageLabel: string;
  activeAccentTextClass: string;
  activeUnderlineClass: string;
  language: AppLanguage;
  onChangeLanguage: (nextLang: AppLanguage) => void;
  studentName: string;
  avatarEmoji?: string;
  courseLabel: string;
  searchItems: TopNavSearchItem[];
  subjects: SubjectDefinition[];
  notifications: TopNavNotification[];
  onNavigate: (section: NavSection, topic?: string) => void;
  onSelectSubject: (subjectId: string) => void;
}

export function TopNavBar({
  onOpenMobileMenu,
  currentGroupLabel,
  currentPageLabel,
  activeAccentTextClass,
  activeUnderlineClass,
  language,
  onChangeLanguage,
  studentName,
  avatarEmoji,
  courseLabel,
  searchItems,
  subjects,
  notifications,
  onNavigate,
  onSelectSubject,
}: TopNavBarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const langRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) {
        setSearchOpen(false);
      }
      if (langRef.current && !langRef.current.contains(target)) {
        setLangOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSearchOpen(false);
        setLangOpen(false);
        setNotifOpen(false);
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
        searchInputRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const subjectItems: TopNavSearchItem[] = subjects.map((subj) => ({
      id: `subj-${subj.id}`,
      label: subj.name,
      group: 'Subject',
      section: 'subjects',
      subjectId: subj.id,
      topic: subj.topics[0],
    }));
    const topicItems: TopNavSearchItem[] = subjects.flatMap((subj) =>
      subj.topics.map((topic) => ({
        id: `topic-${subj.id}-${topic}`,
        label: topic,
        group: subj.shortName,
        section: 'tutor' as NavSection,
        subjectId: subj.id,
        topic,
      })),
    );
    const combined = [...searchItems, ...subjectItems, ...topicItems];
    if (!q) {
      return searchItems.slice(0, 8);
    }
    return combined
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q),
      )
      .slice(0, 8);
  }, [searchQuery, searchItems, subjects]);

  const activeLangMeta =
    LANGUAGE_OPTIONS.find((opt) => opt.code === language) ?? LANGUAGE_OPTIONS[0];
  const avatarPreset =
    AVATAR_PRESETS.find((av) => av.id === (avatarEmoji ?? 'mascot')) ?? AVATAR_PRESETS[0];
  const firstName = studentName.trim().split(' ')[0] || 'Student';
  const initials = studentName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'S';

  const handleSelectResult = (item: TopNavSearchItem) => {
    if (item.subjectId) {
      onSelectSubject(item.subjectId);
    }
    onNavigate(item.section, item.topic);
    setSearchOpen(false);
    setSearchQuery('');
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/88 backdrop-blur-md border-b border-indigo-100/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 sm:gap-5 print:hidden">
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-[2px] opacity-65 ${activeUnderlineClass}`}
      />

      {/* Left: Mobile Drawer Trigger + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0 shrink">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-2 rounded-xl text-slate-700 hover:bg-indigo-50 transition-colors cursor-pointer shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span
            className={`hidden md:inline text-xs font-semibold whitespace-nowrap ${activeAccentTextClass}`}
          >
            {currentGroupLabel}
          </span>
          <span className="hidden md:inline text-slate-300" aria-hidden="true">
            /
          </span>
          <h1 className="font-display text-sm sm:text-[15px] font-bold text-slate-900 truncate whitespace-nowrap">
            {currentPageLabel}
          </h1>
        </div>
      </div>

      {/* Right: Search + Language Dropdown + Notifications + Profile Shortcut */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {/* Search */}
        <div ref={searchRef} className="relative">
          <div className="hidden sm:flex items-center gap-2 h-9 px-3 rounded-xl bg-slate-100/80 border border-slate-200/80 focus-within:bg-white focus-within:border-indigo-300 focus-within:ring-2 focus-within:ring-indigo-100 transition-all w-44 md:w-56 lg:w-64">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search tools, topics..."
              aria-label="Search Study AI tools, subjects, and topics"
              className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <kbd className="hidden lg:inline text-[10px] font-mono text-slate-400 border border-slate-200 bg-white rounded px-1 py-0.5 leading-none shrink-0">
                ⌘K
              </kbd>
            )}
          </div>

          {/* Mobile compact search icon */}
          <button
            type="button"
            onClick={() => {
              setSearchOpen((prev) => !prev);
              setLangOpen(false);
              setNotifOpen(false);
            }}
            aria-label="Search Study AI"
            className="sm:hidden w-9 h-9 rounded-xl border border-slate-200/80 bg-white/90 text-slate-600 hover:text-indigo-700 hover:border-indigo-200 flex items-center justify-center cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>

          {searchOpen && (
            <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl bg-white border border-indigo-100 shadow-xl shadow-indigo-950/12 p-2 z-50">
              <div className="sm:hidden flex items-center gap-2 px-2.5 py-2 mb-1.5 rounded-xl bg-slate-100/80 border border-slate-200/80">
                <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search pages, subjects, topics..."
                  aria-label="Search pages, subjects, and topics"
                  className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <p className="px-2.5 pt-1 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {searchQuery.trim() ? 'Matching results' : 'Quick jump'}
              </p>
              {filteredResults.length === 0 ? (
                <p className="px-2.5 py-4 text-xs text-slate-500 text-center">
                  No matches found for &ldquo;{searchQuery.trim()}&rdquo;.
                </p>
              ) : (
                <div className="max-h-72 overflow-y-auto space-y-0.5">
                  {filteredResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectResult(item)}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left hover:bg-indigo-50/80 transition-colors cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <BookOpen className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        <span className="text-xs font-semibold text-slate-800 truncate">
                          {item.label}
                        </span>
                      </span>
                      <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
                        {item.group}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Language Dropdown */}
        <div ref={langRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setLangOpen((prev) => !prev);
              setNotifOpen(false);
              setSearchOpen(false);
            }}
            aria-label="Select learning language"
            aria-expanded={langOpen}
            className="h-9 px-2.5 sm:px-3 rounded-xl border border-slate-200/90 bg-white hover:bg-indigo-50/60 hover:border-indigo-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Globe className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span className="hidden sm:inline">{activeLangMeta.nativeLabel}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                langOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {langOpen && (
            <div
              role="menu"
              aria-label="Choose language"
              className="absolute right-0 mt-2 w-48 rounded-2xl bg-white border border-indigo-100 shadow-xl shadow-indigo-950/12 p-1.5 z-50"
            >
              {LANGUAGE_OPTIONS.map((opt) => {
                const selected = opt.code === language;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    onClick={() => {
                      onChangeLanguage(opt.code);
                      setLangOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'bg-indigo-50 text-indigo-800 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50 font-medium'
                    }`}
                  >
                    <span>
                      <span className="block leading-tight">{opt.nativeLabel}</span>
                      <span className="block text-[10px] text-slate-400">{opt.label}</span>
                    </span>
                    {selected && <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setLangOpen(false);
              setSearchOpen(false);
            }}
            aria-label="Open study notifications"
            aria-expanded={notifOpen}
            className="relative w-9 h-9 rounded-xl border border-slate-200/90 bg-white hover:bg-indigo-50/60 hover:border-indigo-200 text-slate-600 hover:text-indigo-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <Bell className="w-4 h-4" />
            {notifications.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {notifications.length}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl bg-white border border-indigo-100 shadow-xl shadow-indigo-950/12 p-2 z-50">
              <div className="px-2.5 py-2 flex items-center justify-between border-b border-slate-100">
                <span className="text-xs font-bold text-slate-900">Study Notifications</span>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {notifications.length} active
                </span>
              </div>
              {notifications.length === 0 ? (
                <div className="px-3 py-6 text-center space-y-1.5">
                  <Sparkles className="w-5 h-5 text-indigo-400 mx-auto" />
                  <p className="text-xs font-semibold text-slate-700">All caught up</p>
                  <p className="text-[11px] text-slate-500">
                    New reminders appear here from your quizzes and study plans.
                  </p>
                </div>
              ) : (
                <div className="pt-1.5 space-y-1 max-h-72 overflow-y-auto">
                  {notifications.map((note) => {
                    const accentClass =
                      note.tone === 'warning'
                        ? 'text-amber-700 bg-amber-50/70'
                        : note.tone === 'goal'
                          ? 'text-emerald-700 bg-emerald-50/70'
                          : 'text-indigo-700 bg-indigo-50/70';
                    return (
                      <button
                        key={note.id}
                        type="button"
                        onClick={() => {
                          onNavigate(note.section, note.topic);
                          setNotifOpen(false);
                        }}
                        className="w-full text-left p-2.5 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer space-y-0.5"
                      >
                        <span
                          className={`inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded ${accentClass}`}
                        >
                          {note.tone === 'warning'
                            ? 'Revision'
                            : note.tone === 'goal'
                              ? 'Study Plan'
                              : 'Suggested'}
                        </span>
                        <p className="text-xs font-semibold text-slate-900 leading-snug pt-0.5">
                          {note.title}
                        </p>
                        <p className="text-[11px] text-slate-500 leading-snug">{note.detail}</p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Profile Shortcut */}
        <button
          type="button"
          onClick={() => onNavigate('profile')}
          title={`${studentName} · ${courseLabel}`}
          aria-label="Open Student Profile"
          className="h-9 pl-1 pr-1 md:pr-2.5 rounded-xl border border-slate-200/90 bg-white hover:bg-indigo-50/60 hover:border-indigo-200 inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0"
        >
          <span className="w-7 h-7 rounded-lg overflow-hidden bg-gradient-to-br from-blue-600 to-violet-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
            {avatarPreset.emoji === 'mascot' ? (
              <img
                src={MASCOT_IMAGE_URL}
                alt={studentName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : avatarPreset.emoji ? (
              <span aria-hidden="true" className="text-sm">
                {avatarPreset.emoji}
              </span>
            ) : (
              initials
            )}
          </span>
          <span className="hidden md:inline text-xs font-semibold text-slate-800 max-w-[96px] truncate whitespace-nowrap">
            {firstName}
          </span>
        </button>
      </div>
    </header>
  );
}
