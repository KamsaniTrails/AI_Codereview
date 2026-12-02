import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Loader2, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';

interface GitHubCallbackViewProps {
  onSuccess: () => void;
}

export const GitHubCallbackView: React.FC<GitHubCallbackViewProps> = ({ onSuccess }) => {
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [syncedCount, setSyncedCount] = useState<number>(0);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const installationIdStr = params.get('installation_id');

    if (!installationIdStr) {
      setStatus('error');
      setErrorMessage('No installation_id found in GitHub callback query parameters.');
      return;
    }

    const installationId = parseInt(installationIdStr, 10);
    if (isNaN(installationId)) {
      setStatus('error');
      setErrorMessage('Invalid installation_id parameter received from GitHub.');
      return;
    }

    api
      .syncInstallation(installationId)
      .then((res) => {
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
                Syncing authorized repositories and queuing AST indexing...
              </p>
            </div>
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
