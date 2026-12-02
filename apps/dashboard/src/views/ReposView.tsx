import React, { useState, useEffect, useRef } from 'react';
import { api, type Repo } from '../api.js';
import {
  RefreshCw,
  Database,
  GitBranch,
  GitCommit,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  ExternalLink,
  Plus,
  ArrowRight,
  RotateCcw
} from 'lucide-react';

interface ReposViewProps {
  onViewReviews?: () => void;
}

export const ReposView: React.FC<ReposViewProps> = ({ onViewReviews }) => {
  const [repos, setRepos] = useState<Repo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionInProgressId, setActionInProgressId] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const [repoInput, setRepoInput] = useState('KamsaniTrails/AI_Codereview');
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectSuccess, setConnectSuccess] = useState<string | null>(null);
  const [suggestedRepos, setSuggestedRepos] = useState<
    Array<{ fullName: string; description?: string }>
  >([]);

  const appSlug = (import.meta as any).env?.VITE_GITHUB_APP_SLUG || 'ai-code-reviewer-kamsani';
  const addRepoUrl = `https://github.com/apps/${appSlug}/installations/new`;

  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadRepos = async (isBackgroundPoll = false) => {
    if (!isBackgroundPoll) {
      setLoading(true);
      setError(null);
    }
    try {
      const data = await api.getRepos();
      setRepos(data);
      setError(null);
    } catch (err: any) {
      if (!isBackgroundPoll) {
        setError(err.message || 'Failed to load repositories');
      }
    } finally {
      if (!isBackgroundPoll) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    loadRepos();
    api.getSuggestedRepos().then(setSuggestedRepos).catch(() => {});
  }, []);

  useEffect(() => {
    const hasActiveJobs = repos.some((r) => {
      const st = r.indexStatus?.toUpperCase();
      return st === 'PENDING' || st === 'INDEXING';
    });

    if (hasActiveJobs) {
      pollTimerRef.current = setInterval(() => {
        loadRepos(true);
      }, 5000);
    } else if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }

    return () => {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [repos]);

  const handleQuickConnect = async (customRepo?: string) => {
    const target = (customRepo || repoInput).trim();
    if (!target) return;

    setIsConnecting(true);
    setError(null);
    setConnectSuccess(null);

    try {
      const res = await api.connectRepo(target);
      setConnectSuccess(res.message);
      await loadRepos();
    } catch (err: any) {
      setError(err.message || 'Failed to connect repository');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleSyncAll = async () => {
    setIsSyncing(true);
    setError(null);
    try {
      const res = await api.syncInstallation();
      if (res.staticMode) {
        setConnectSuccess(
          'Enter any public GitHub repository (owner/repo) below to import its pull requests directly.'
        );
      } else {
        setConnectSuccess(`Synced ${res.count} repositories from GitHub.`);
      }
      await loadRepos();
    } catch (err: any) {
      setError(err.message || 'Failed to sync installations');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleReindex = async (repoId: string) => {
    setActionInProgressId(repoId);
    try {
      await api.reindexRepo(repoId);
      await loadRepos(true);
    } catch (err: any) {
      setError(err.message || 'Reindexing failed');
    } finally {
      setActionInProgressId(null);
    }
  };

  const handleResetDemo = () => {
    api.resetConnectedRepos();
    setConnectSuccess(null);
    setError(null);
    loadRepos();
  };

  const getStatusBadge = (status: string) => {
    const s = status?.toUpperCase();
    switch (s) {
      case 'INDEXED':
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20">
            <CheckCircle2 className="w-3 h-3" />
            <span>Indexed</span>
          </span>
        );
      case 'INDEXING':
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>Indexing</span>
          </span>
        );
      case 'FAILED':
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20">
            <AlertCircle className="w-3 h-3" />
            <span>Failed</span>
          </span>
        );
      case 'PENDING':
      default:
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-xs font-medium bg-zinc-100 text-zinc-600 border border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700">
            <Clock className="w-3 h-3" />
            <span>Pending</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Repositories
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Connect any public GitHub repository to load its pull requests and inspect diffs.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            onClick={() => handleSyncAll()}
            disabled={isSyncing}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 disabled:opacity-50 text-xs font-medium text-white dark:text-zinc-900 transition-colors"
          >
            {isSyncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            <span>{isSyncing ? 'Syncing...' : 'Sync GitHub'}</span>
          </button>

          <button
            onClick={handleResetDemo}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
            title="Reset locally connected repositories"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <a
            href={addRepoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Install App</span>
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>
        </div>
      </div>

      {/* Repository Connect Form */}
      <div className="p-5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Connect a GitHub repository
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Paste a public GitHub URL or <code className="font-mono">owner/repo</code> to load its real pull requests and run code checks in one click.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleQuickConnect();
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={repoInput}
            onChange={(e) => setRepoInput(e.target.value)}
            placeholder="owner/repository or https://github.com/owner/repo"
            className="flex-1 px-3 py-2 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-md text-zinc-900 dark:text-zinc-100 text-xs font-mono placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
          />
          <button
            type="submit"
            disabled={isConnecting || !repoInput.trim()}
            className="flex items-center justify-center space-x-1.5 px-4 py-2 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 disabled:opacity-50 text-white dark:text-zinc-900 text-xs font-medium transition-colors"
          >
            {isConnecting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Fetching PRs...</span>
              </>
            ) : (
              <span>Connect & Load PRs</span>
            )}
          </button>
        </form>

        {suggestedRepos.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 pt-1">
            <span>Try sample repo:</span>
            {suggestedRepos.map((sr) => (
              <button
                key={sr.fullName}
                onClick={() => {
                  setRepoInput(sr.fullName);
                  handleQuickConnect(sr.fullName);
                }}
                className="px-2 py-0.5 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 rounded border border-zinc-200 dark:border-zinc-700 font-mono transition-colors"
              >
                {sr.fullName}
              </button>
            ))}
          </div>
        )}

        {connectSuccess && (
          <div className="p-2.5 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-xs rounded-md flex items-center justify-between gap-2">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>{connectSuccess}</span>
            </div>
            {onViewReviews && (
              <button
                onClick={onViewReviews}
                className="font-semibold underline flex items-center space-x-1 whitespace-nowrap"
              >
                <span>View Pull Requests</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => loadRepos()} className="font-medium underline whitespace-nowrap">
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 text-zinc-500 space-y-2">
          <Loader2 className="w-6 h-6 animate-spin" />
          <p className="text-sm">Loading repositories...</p>
        </div>
      ) : repos.length === 0 ? (
        <div className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 rounded-lg p-10 text-center max-w-md mx-auto space-y-3">
          <Database className="w-6 h-6 text-zinc-400 mx-auto" />
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            No repositories connected
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Enter a repository slug above or install the GitHub App to load pull requests.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {repos.map((repo) => {
            const isActing = actionInProgressId === repo.id;
            const statusUpper = repo.indexStatus?.toUpperCase();
            const isIndexing = statusUpper === 'INDEXING';
            const isFailed = statusUpper === 'FAILED';

            return (
              <div
                key={repo.id}
                className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 rounded-lg p-4 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex items-center space-x-2.5 min-w-0">
                      <div className="p-2 bg-zinc-100 dark:bg-zinc-800 rounded-md text-zinc-600 dark:text-zinc-400 flex-shrink-0">
                        <Database className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-medium text-sm text-zinc-900 dark:text-zinc-100 truncate">
                          {repo.fullName}
                        </h3>
                        <div className="flex items-center space-x-3 text-xs text-zinc-500 mt-0.5 font-mono">
                          <span className="flex items-center space-x-1">
                            <GitBranch className="w-3 h-3" />
                            <span>{repo.defaultBranch || 'main'}</span>
                          </span>
                          <span className="flex items-center space-x-1">
                            <GitCommit className="w-3 h-3" />
                            <span>{repo.lastIndexedSha?.slice(0, 7) || 'HEAD'}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex-shrink-0">{getStatusBadge(repo.indexStatus)}</div>
                  </div>

                  {isFailed && repo.indexError && (
                    <div className="text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded p-2">
                      <p className="font-mono text-[11px] break-all">{repo.indexError}</p>
                    </div>
                  )}
                </div>

                <div className="text-xs text-zinc-500 border-t border-zinc-200 dark:border-zinc-800 pt-3 flex justify-between items-center">
                  <div className="truncate max-w-[65%]">
                    Analyzers:{' '}
                    <span className="text-zinc-700 dark:text-zinc-300 font-mono">
                      {(repo.activeAgents || repo.settings?.enabledAgents || ['bug', 'security', 'quality', 'test']).join(', ')}
                    </span>
                  </div>

                  <button
                    disabled={isActing || isIndexing}
                    onClick={() => handleReindex(repo.id)}
                    className={`flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                      isFailed
                        ? 'bg-rose-600 hover:bg-rose-500 text-white'
                        : 'border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 disabled:opacity-50'
                    }`}
                  >
                    <RefreshCw className={`w-3 h-3 ${isActing || isIndexing ? 'animate-spin' : ''}`} />
                    <span>{isActing || isIndexing ? 'Syncing' : isFailed ? 'Retry' : 'Refresh'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
