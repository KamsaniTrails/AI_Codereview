import React, { useState, useEffect } from 'react';
import { api, type Repo } from '../api.js';
import { Save, CheckCircle2 } from 'lucide-react';

export const SettingsView: React.FC = () => {
  const [repos, setRepos] = useState<Repo[]>([]);
  const [selectedRepoId, setSelectedRepoId] = useState<string>('');
  const [settings, setSettings] = useState<Repo['settings']>({
    confidenceThreshold: 0.60,
    enabledAgents: ['bug', 'security', 'quality', 'test'],
    ignoreGlobs: ['**/node_modules/**', '**/dist/**'],
    maxComments: 10,
    reviewDrafts: false
  });
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    const data = await api.getRepos();
    setRepos(data);
    if (data.length > 0) {
      setSelectedRepoId(data[0].id);
      setSettings(data[0].settings);
    }
  };

  const handleRepoSelect = (repoId: string) => {
    setSelectedRepoId(repoId);
    const found = repos.find((r) => r.id === repoId);
    if (found) {
      setSettings(found.settings);
    }
  };

  const handleToggleAgent = (agent: string) => {
    setSettings((prev) => {
      const exists = prev.enabledAgents.includes(agent);
      return {
        ...prev,
        enabledAgents: exists
          ? prev.enabledAgents.filter((a) => a !== agent)
          : [...prev.enabledAgents, agent]
      };
    });
  };

  const handleSave = async () => {
    if (!selectedRepoId) return;
    await api.updateRepoSettings(selectedRepoId, settings);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Review Policy
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
          Configure confidence thresholds, active analyzers, and comment caps per repository.
        </p>
      </div>

      <div className="flex items-center space-x-3">
        <label className="text-xs text-zinc-600 dark:text-zinc-400 font-medium">Repository:</label>
        <select
          value={selectedRepoId}
          onChange={(e) => handleRepoSelect(e.target.value)}
          className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-md px-3 py-1.5 text-xs font-medium text-zinc-900 dark:text-zinc-100 focus:outline-none"
        >
          {repos.map((r) => (
            <option key={r.id} value={r.id}>
              {r.fullName}
            </option>
          ))}
        </select>
      </div>

      <div className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 rounded-lg p-6 space-y-6">
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Confidence threshold
            </label>
            <span className="text-xs font-mono text-zinc-700 dark:text-zinc-300 font-semibold">
              {(settings.confidenceThreshold * 100).toFixed(0)}%
            </span>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Findings below this confidence score are suppressed from inline pull request comments.
          </p>
          <input
            type="range"
            min="0.30"
            max="0.95"
            step="0.05"
            value={settings.confidenceThreshold}
            onChange={(e) =>
              setSettings({ ...settings, confidenceThreshold: parseFloat(e.target.value) })
            }
            className="w-full accent-zinc-900 dark:accent-zinc-100 cursor-pointer"
          />
        </div>

        <div className="space-y-3 pt-5 border-t border-zinc-200 dark:border-zinc-800">
          <label className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            Active analyzers
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {[
              { id: 'bug', label: 'Bug risks (nulls, race conditions, logic)' },
              { id: 'security', label: 'Security (injection, secrets, auth)' },
              { id: 'quality', label: 'Code quality (complexity, dead code)' },
              { id: 'test', label: 'Test coverage (missing edge cases)' }
            ].map((agent) => (
              <label
                key={agent.id}
                className="flex items-center space-x-2.5 p-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-md cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={settings.enabledAgents.includes(agent.id)}
                  onChange={() => handleToggleAgent(agent.id)}
                  className="rounded accent-zinc-900 dark:accent-zinc-100"
                />
                <span className="text-xs text-zinc-700 dark:text-zinc-300">{agent.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-5 border-t border-zinc-200 dark:border-zinc-800">
          <label className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            Maximum comments per PR
          </label>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Caps inline comments per review. Critical findings are always included.
          </p>
          <input
            type="number"
            min="1"
            max="50"
            value={settings.maxComments}
            onChange={(e) =>
              setSettings({ ...settings, maxComments: parseInt(e.target.value, 10) || 10 })
            }
            className="w-28 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-md px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 font-mono"
          />
        </div>

        <div className="flex items-center justify-between pt-5 border-t border-zinc-200 dark:border-zinc-800">
          <div>
            <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Review draft pull requests
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              Skip draft PRs until marked ready for review when disabled.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.reviewDrafts}
            onChange={(e) => setSettings({ ...settings, reviewDrafts: e.target.checked })}
            className="rounded accent-zinc-900 dark:accent-zinc-100 w-4 h-4 cursor-pointer"
          />
        </div>

        <div className="pt-2 flex items-center space-x-3">
          <button
            onClick={handleSave}
            className="flex items-center space-x-1.5 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 text-xs font-medium rounded-md transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save changes</span>
          </button>
          {savedSuccess && (
            <span className="flex items-center space-x-1 text-emerald-600 dark:text-emerald-400 text-xs font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Saved</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
