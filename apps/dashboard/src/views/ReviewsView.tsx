import React, { useState, useEffect } from 'react';
import { api, type Review } from '../api.js';
import {
  GitPullRequest,
  ArrowRight,
  CheckCircle2,
  Clock,
  XCircle,
  Ban,
  Loader2,
  RefreshCw,
  MessageSquare,
  Plus
} from 'lucide-react';

interface ReviewsViewProps {
  onSelectReview: (id: string, tab?: 'diff' | 'chat' | 'findings' | 'debug') => void;
  onOpenAskAi?: () => void;
  onOpenRepos?: () => void;
}

export const ReviewsView: React.FC<ReviewsViewProps> = ({
  onSelectReview,
  onOpenAskAi,
  onOpenRepos
}) => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.getReviews();
      setReviews(data);
    } catch (err) {
      console.warn('Failed to load reviews:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickImport = async (repoName: string) => {
    setConnecting(true);
    try {
      await api.connectRepo(repoName);
      await load();
    } catch (err: any) {
      alert(err.message || 'Failed to import repository PRs');
    } finally {
      setConnecting(false);
    }
  };

  const filtered = statusFilter === 'all' ? reviews : reviews.filter((r) => r.status === statusFilter);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'done':
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20">
            <CheckCircle2 className="w-3 h-3" />
            <span>Done</span>
          </span>
        );
      case 'running':
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20">
            <Clock className="w-3 h-3" />
            <span>Running</span>
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20">
            <Ban className="w-3 h-3" />
            <span>Cancelled</span>
          </span>
        );
      case 'failed':
      default:
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20">
            <XCircle className="w-3 h-3" />
            <span>Failed</span>
          </span>
        );
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-zinc-500 dark:text-zinc-400 space-y-3">
        <Loader2 className="w-6 h-6 animate-spin text-zinc-600 dark:text-zinc-400" />
        <p className="text-sm">Loading pull request reviews...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Pull Request Reviews
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Review runs and inline diagnostics across connected repositories.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          {onOpenRepos && (
            <button
              onClick={onOpenRepos}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 text-xs font-medium transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Connect Repo</span>
            </button>
          )}

          <button
            onClick={load}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>

          <div className="flex space-x-0.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-0.5 rounded-md">
            {['all', 'done', 'running', 'cancelled'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded text-xs font-medium capitalize transition-colors ${
                  statusFilter === st
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </div>

      {reviews.length === 0 ? (
        <div className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 rounded-xl p-10 text-center max-w-lg mx-auto space-y-4">
          <div className="w-11 h-11 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 rounded-lg flex items-center justify-center mx-auto">
            <GitPullRequest className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              No pull request reviews yet
            </h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Connect a public GitHub repository to load its pull requests and inspect findings.
            </p>
          </div>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <button
              onClick={() => handleQuickImport('KamsaniTrails/AI_Codereview')}
              disabled={connecting}
              className="inline-flex items-center space-x-2 px-4 py-2 rounded-md bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 dark:text-zinc-900 disabled:opacity-50 text-white text-xs font-medium transition-colors"
            >
              {connecting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Connecting...</span>
                </>
              ) : (
                <span>Load KamsaniTrails/AI_Codereview</span>
              )}
            </button>

            {onOpenAskAi && (
              <button
                onClick={onOpenAskAi}
                className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-md bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 text-xs font-medium transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Open Assistant</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 rounded-lg overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-zinc-700 dark:text-zinc-300">
              <thead className="bg-zinc-50 dark:bg-zinc-950/60 text-xs uppercase tracking-wider text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800">
                <tr>
                  <th className="px-5 py-3 font-medium">Pull Request</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Model</th>
                  <th className="px-5 py-3 font-medium">Usage</th>
                  <th className="px-5 py-3 font-medium">Summary</th>
                  <th className="px-5 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {filtered.map((rev) => (
                  <tr
                    key={rev.id}
                    className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    <td className="px-5 py-3.5 font-medium text-zinc-900 dark:text-zinc-100">
                      <div className="flex items-center space-x-2">
                        <GitPullRequest className="w-4 h-4 text-zinc-400" />
                        <span>PR #{rev.prNumber}</span>
                      </div>
                      <div className="text-xs text-zinc-500 font-mono mt-0.5 pl-6">
                        {rev.repoFullName ? `${rev.repoFullName} · ` : ''}
                        {rev.headSha?.slice(0, 7) || 'HEAD'}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">{getStatusBadge(rev.status)}</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-zinc-600 dark:text-zinc-400">
                      {rev.model}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs">
                      <div className="text-zinc-800 dark:text-zinc-200">
                        {(rev.tokensIn || 0) + (rev.tokensOut || 0)} tok
                      </div>
                      <div className="text-zinc-500">${Number(rev.costUsd || 0).toFixed(4)}</div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-zinc-600 dark:text-zinc-400 max-w-xs truncate">
                      {rev.summary || 'Review completed.'}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                      <button
                        onClick={() => onSelectReview(rev.id, 'chat')}
                        className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-700 rounded-md text-xs font-medium border border-zinc-200 dark:border-zinc-700 transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Ask</span>
                      </button>

                      <button
                        onClick={() => onSelectReview(rev.id, 'diff')}
                        className="inline-flex items-center space-x-1 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 rounded-md text-xs font-medium transition-colors"
                      >
                        <span>Inspect</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
