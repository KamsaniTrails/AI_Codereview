import React, { useState, useEffect } from 'react';
import { Navigation, type TabType } from './components/Navigation.js';
import { ReviewsView } from './views/ReviewsView.js';
import { ReviewDetailView } from './views/ReviewDetailView.js';
import { AskAiView } from './views/AskAiView.js';
import { ReposView } from './views/ReposView.js';
import { SettingsView } from './views/SettingsView.js';
import { InsightsView } from './views/InsightsView.js';
import { EvalsView } from './views/EvalsView.js';
import { GitHubCallbackView } from './views/GitHubCallbackView.js';

export const App: React.FC = () => {
  const isCallbackPath =
    typeof window !== 'undefined' &&
    window.location.pathname.startsWith('/github/callback');

  const [isCallback, setIsCallback] = useState(isCallbackPath);
  const [currentTab, setCurrentTab] = useState<TabType>(isCallbackPath ? 'repos' : 'reviews');
  const [selectedReviewId, setSelectedReviewId] = useState<string | null>(null);
  const [reviewInitialTab, setReviewInitialTab] = useState<'diff' | 'chat' | 'findings' | 'debug'>('diff');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('cr-theme');
      if (saved === 'dark' || saved === 'light') return saved;
    }
    return 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('cr-theme', theme);
  }, [theme]);

  useEffect(() => {
    const handlePopState = () => {
      setIsCallback(window.location.pathname.startsWith('/github/callback'));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleSelectReview = (id: string, tab: 'diff' | 'chat' | 'findings' | 'debug' = 'diff') => {
    setReviewInitialTab(tab);
    setSelectedReviewId(id);
  };

  const handleBackToReviews = () => {
    setSelectedReviewId(null);
  };

  const handleTabChange = (tab: TabType) => {
    setSelectedReviewId(null);
    setIsCallback(false);
    setCurrentTab(tab);
  };

  const handleCallbackSuccess = () => {
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/');
    }
    setIsCallback(false);
    setCurrentTab('repos');
  };

  const handleCallbackViewReviews = () => {
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/');
    }
    setIsCallback(false);
    setCurrentTab('reviews');
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 flex flex-col transition-colors">
      <Navigation
        currentTab={currentTab}
        onTabChange={handleTabChange}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {isCallback ? (
          <GitHubCallbackView
            onSuccess={handleCallbackSuccess}
            onViewReviews={handleCallbackViewReviews}
          />
        ) : selectedReviewId ? (
          <ReviewDetailView
            reviewId={selectedReviewId}
            initialTab={reviewInitialTab}
            onBack={handleBackToReviews}
          />
        ) : (
          <>
            {currentTab === 'reviews' && (
              <ReviewsView
                onSelectReview={handleSelectReview}
                onOpenAskAi={() => handleTabChange('ask-ai')}
                onOpenRepos={() => handleTabChange('repos')}
              />
            )}
            {currentTab === 'ask-ai' && (
              <AskAiView onSelectReview={handleSelectReview} />
            )}
            {currentTab === 'repos' && (
              <ReposView onViewReviews={() => handleTabChange('reviews')} />
            )}
            {currentTab === 'settings' && <SettingsView />}
            {currentTab === 'insights' && <InsightsView />}
            {currentTab === 'evals' && <EvalsView />}
          </>
        )}
      </main>

      <footer className="border-t border-zinc-200 dark:border-zinc-800/80 py-5 text-center text-xs text-zinc-500 dark:text-zinc-500">
        Code Reviewer — Automated Pull Request Analysis
      </footer>
    </div>
  );
};

export default App;
