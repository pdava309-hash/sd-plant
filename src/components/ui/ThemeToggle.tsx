import { Moon, Sun } from 'lucide-react';
import { useTheme, type Theme } from '../../lib/useTheme';

const OPTIONS: { value: Theme; label: string; icon: React.ReactNode }[] = [
  { value: 'light', label: 'Terang', icon: <Sun className="w-3.5 h-3.5" /> },
  { value: 'dark', label: 'Gelap', icon: <Moon className="w-3.5 h-3.5" /> },
];

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  return (
    <div
      role="group"
      aria-label="Pilih tema tampilan"
      className="inline-flex p-0.5 rounded-full border border-slate-200 bg-white dark:border-[#2A3B54] dark:bg-[#12233A]"
    >
      {OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={theme === o.value}
          onClick={() => setTheme(o.value)}
          className={`inline-flex items-center gap-1.5 min-h-[32px] px-3 rounded-full text-xs font-semibold cursor-pointer transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-600/20 ${
            theme === o.value
              ? 'bg-blue-600 text-white dark:bg-blue-500'
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}
