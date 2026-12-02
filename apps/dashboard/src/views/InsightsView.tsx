import React, { useState, useEffect } from 'react';
import { api, type InsightsData } from '../api.js';
import { BarChart2, TrendingUp, CheckCircle, Clock, DollarSign, AlertTriangle } from 'lucide-react';

export const InsightsView: React.FC = () => {
  const [data, setData] = useState<InsightsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getInsights();
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  if (loading || !data) {
    return <div className="text-center py-16 text-sm text-zinc-500">Loading analytics...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Review Analytics
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
          Acceptance rates, latency, per-review cost, and category feedback metrics.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 rounded-lg space-y-1">
          <div className="flex justify-between items-center text-zinc-500 dark:text-zinc-400 text-xs font-medium">
            <span>Acceptance Rate</span>
            <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
            {(data.acceptanceRate * 100).toFixed(0)}%
          </div>
          <div className="text-xs text-zinc-500">Verified helpful findings</div>
        </div>

        <div className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 rounded-lg space-y-1">
          <div className="flex justify-between items-center text-zinc-500 dark:text-zinc-400 text-xs font-medium">
            <span>Avg Duration</span>
            <Clock className="w-4 h-4 text-zinc-500" />
          </div>
          <div className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
            {data.avgReviewDurationSec}s
          </div>
          <div className="text-xs text-zinc-500">End-to-end pipeline time</div>
        </div>

        <div className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 rounded-lg space-y-1">
          <div className="flex justify-between items-center text-zinc-500 dark:text-zinc-400 text-xs font-medium">
            <span>Avg Cost / Review</span>
            <DollarSign className="w-4 h-4 text-zinc-500" />
          </div>
          <div className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
            ${data.avgCostPerReviewUsd.toFixed(4)}
          </div>
          <div className="text-xs text-zinc-500">Token cost per PR run</div>
        </div>

        <div className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 rounded-lg space-y-1">
          <div className="flex justify-between items-center text-zinc-500 dark:text-zinc-400 text-xs font-medium">
            <span>Total Reviews</span>
            <TrendingUp className="w-4 h-4 text-zinc-500" />
          </div>
          <div className="text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
            {data.totalReviews}
          </div>
          <div className="text-xs text-zinc-500">{data.completedReviews} completed</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 rounded-lg space-y-4">
          <h3 className="font-semibold text-zinc-900 dark:text-zinc-100 text-sm flex items-center space-x-2">
            <BarChart2 className="w-4 h-4 text-zinc-500" />
            <span>Findings by Category</span>
          </h3>
          <div className="space-y-3">
            {Object.entries(data.findingsByCategory).map(([cat, count]) => {
              const total = Object.values(data.findingsByCategory).reduce((a, b) => a + b, 0);
              const pct = total > 0 ? (count / total) * 100 : 0;
              return (
                <div key={cat} className="space-y-1">
                  <div className="flex justify-between text-xs text-zinc-600 dark:text-zinc-300 font-mono capitalize">
                    <span>{cat}</span>
                    <span>
                      {count} ({pct.toFixed(0)}%)
                    </span>
                  </div>
                  <div className="w-full bg-zinc-100 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-zinc-800 dark:bg-zinc-200 h-full rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 rounded-lg space-y-4">
          <h3 className="font-semibold text-zinc-900 dark:text-zinc-100 text-sm flex items-center space-x-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>Category Threshold Adjustments</span>
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
            Categories receiving consistent negative feedback automatically raise their minimum confidence threshold to prevent noisy PR comments.
          </p>

          <div className="space-y-2.5 pt-1">
            {data.noisiestCategories.map((item) => (
              <div
                key={item.category}
                className="flex justify-between items-center p-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-md"
              >
                <span className="text-xs font-medium capitalize text-zinc-900 dark:text-zinc-200">
                  {item.category}
                </span>
                <span className="text-xs px-2 py-0.5 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 rounded font-mono border border-amber-200 dark:border-amber-500/20">
                  {item.unhelpfulCount} downvotes (+15% threshold)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
