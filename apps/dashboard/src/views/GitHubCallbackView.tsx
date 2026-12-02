import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Loader2, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';

interface GitHubCallbackViewProps {
  onSuccess: () => void;
  onViewReviews?: () => void;
}

export const GitHubCallbackView: React.FC<GitHubCallbackViewProps> = ({
  onSuccess,
  onViewReviews
}) => {
  const [status, setStatus] = useState<'loading' | 'success' | 'static-connect' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [syncedCount, setSyncedCount] = useState<number>(0);
  const [installationId, setInstallationId] = useState<number | null>(null);
  const [repoSlug, setRepoSlug] = useState('');
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const installationIdStr = params.get('installation_id');

    if (!installationIdStr) {
      setStatus('static-connect');
      return;
    }

    const parsedId = parseInt(installationIdStr, 10);
    if (isNaN(parsedId)) {
      setStatus('error');
      setErrorMessage('Invalid installation_id parameter received from GitHub.');
      return;
    }

    setInstallationId(parsedId);

    api
      .syncInstallation(parsedId)
      .then((res) => {
        if (res.staticMode) {
          setStatus('static-connect');
          return;
        }
        setSyncedCount(res.count ?? (res.repos ? res.repos.length : 0));
        setStatus('success');
        setTimeout(() => {
          onSuccess();
        }, 1500);
      })
      .catch((err) => {
        setStatus('error');
        setErrorMessage(err.message || 'Failed to sync repositories from GitHub installation.');
      });
  }, [onSuccess]);

  const handleLoadPublicRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoSlug.trim()) return;
    setConnecting(true);
    setErrorMessage(null);
    try {
      await api.connectRepo(repoSlug.trim());
      if (onViewReviews) {
        onViewReviews();
      } else {
        onSuccess();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Could not fetch repository pull requests.');
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-8 shadow-sm text-center space-y-5">
        {status === 'loading' && (
          <div className="space-y-3">
            <div className="w-12 h-12 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 rounded-lg flex items-center justify-center mx-auto">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                Connecting GitHub App
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Syncing authorized repositories...
              </p>
            </div>
          </div>
        )}

        {status === 'static-connect' && (
          <div className="space-y-4 text-left">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-lg flex items-center justify-center border border-emerald-200 dark:border-emerald-500/20 flex-shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  GitHub App Connected{installationId ? ` (#${installationId})` : ''}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Enter your public GitHub repository to load its pull requests immediately.
                </p>
              </div>
            </div>

            <form onSubmit={handleLoadPublicRepo} className="space-y-3">
              <input
                type="text"
                value={repoSlug}
                onChange={(e) => setRepoSlug(e.target.value)}
                placeholder="owner/repository or GitHub URL"
                className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-md text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-zinc-400"
                autoFocus
              />

              {errorMessage && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{errorMessage}</p>
              )}

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onSuccess}
                  className="px-3 py-2 text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
                >
                  Skip to Repositories
                </button>
                <button
                  type="submit"
                  disabled={connecting || !repoSlug.trim()}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 disabled:opacity-50 text-white dark:text-zinc-900 rounded-md text-xs font-medium transition-colors"
                >
                  {connecting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Loading PRs...</span>
                    </>
                  ) : (
                    <>
                      <span>Show Pull Requests</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-4">
            <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-lg flex items-center justify-center mx-auto border border-emerald-200 dark:border-emerald-500/20">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                Repositories Connected
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Synced {syncedCount} {syncedCount === 1 ? 'repository' : 'repositories'}. Redirecting...
              </p>
            </div>
            <button
              onClick={onSuccess}
              className="inline-flex items-center space-x-1.5 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 rounded-md text-xs font-medium transition-colors"
            >
              <span>Go to Repositories</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-4">
            <div className="w-12 h-12 bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 rounded-lg flex items-center justify-center mx-auto border border-rose-200 dark:border-rose-500/20">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">Sync Failed</h2>
              <p className="text-xs text-rose-700 dark:text-rose-300 font-mono bg-rose-50 dark:bg-rose-950/40 p-2.5 rounded-md border border-rose-200 dark:border-rose-900/50 break-words">
                {errorMessage}
              </p>
            </div>
            <button
              onClick={onSuccess}
              className="inline-flex items-center space-x-1.5 px-4 py-2 border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 rounded-md text-xs font-medium transition-colors"
            >
              <span>Continue to Repositories</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
