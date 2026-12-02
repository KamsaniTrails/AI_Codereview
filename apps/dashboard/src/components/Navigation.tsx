import React from 'react';
import {
  GitPullRequest,
  Database,
  SlidersHorizontal,
  BarChart2,
  CheckCircle2,
  MessageSquare,
  Sun,
  Moon
} from 'lucide-react';

export type TabType = 'reviews' | 'ask-ai' | 'repos' | 'settings' | 'insights' | 'evals';

interface NavigationProps {
  currentTab: TabType;
  onTabChange: (tab: TabType) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export const Navigation: React.FC<NavigationProps> = ({
  currentTab,
  onTabChange,
  theme,
  onToggleTheme
}) => {
  const tabs = [
    { id: 'reviews' as TabType, label: 'Pull Requests', icon: GitPullRequest },
    { id: 'repos' as TabType, label: 'Repositories', icon: Database },
    { id: 'ask-ai' as TabType, label: 'Assistant', icon: MessageSquare },
    { id: 'insights' as TabType, label: 'Analytics', icon: BarChart2 },
    { id: 'evals' as TabType, label: 'Benchmarks', icon: CheckCircle2 },
    { id: 'settings' as TabType, label: 'Settings', icon: SlidersHorizontal }
  ];

  return (
    <header className="border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        <div
          className="flex items-center space-x-2.5 cursor-pointer flex-shrink-0"
          onClick={() => onTabChange('reviews')}
        >
          <img src="/logo.svg" alt="Code Reviewer" className="w-7 h-7 rounded-md" />
          <span className="font-semibold text-sm tracking-tight text-zinc-900 dark:text-zinc-100">
            Code Reviewer
          </span>
        </div>

        <nav className="flex items-center space-x-1 overflow-x-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = currentTab === tab.id;

            return (
              <button
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100'
                    : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-50 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <button
          onClick={onToggleTheme}
          className="p-2 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors flex-shrink-0"
          title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          aria-label="Toggle color theme"
        >
          {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
        </button>
      </div>
    </header>
  );
};
