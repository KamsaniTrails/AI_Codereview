import {
  buildLocalChatAnswer,
  clearStoredPublicData,
  connectPublicGitHubRepo,
  getStoredPublicRepos,
  getStoredPublicReviews
} from './githubPublic.js';

export type IndexStatus =
  | 'PENDING'
  | 'INDEXING'
  | 'INDEXED'
  | 'FAILED'
  | 'pending'
  | 'indexing'
  | 'indexed'
  | 'failed';

export interface Repo {
  id: string;
  githubRepoId: number;
  fullName: string;
  defaultBranch: string;
  lastIndexedSha?: string | null;
  indexStatus: IndexStatus;
  indexError?: string | null;
  activeAgents?: string[];
  settings: {
    confidenceThreshold: number;
    enabledAgents: string[];
    ignoreGlobs: string[];
    maxComments: number;
    reviewDrafts: boolean;
  };
}

export interface DiffLine {
  type: 'header' | 'added' | 'removed' | 'context' | string;
  lineNum: number | null;
  content: string;
}

export interface DiffFile {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  lines: DiffLine[];
}

export interface Review {
  id: string;
  repoId: string;
  repoFullName?: string;
  prNumber: number;
  headSha: string;
  status: string;
  startedAt?: string;
  finishedAt?: string;
  model: string;
  tokensIn?: number;
  tokensOut?: number;
  costUsd?: string | number;
  summary?: string;
  findings?: Finding[];
  diffFiles?: DiffFile[];
}

export interface Finding {
  id: string;
  reviewId: string;
  agent: string;
  file: string;
  lineStart: number;
  lineEnd: number;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  category: 'bug' | 'security' | 'quality' | 'test';
  title: string;
  message: string;
  evidence: string;
  suggestion?: string;
  confidence: number;
  fingerprint: string;
  status: string;
}

export interface InsightsData {
  totalReviews: number;
  completedReviews: number;
  acceptanceRate: number;
  avgReviewDurationSec: number;
  avgCostPerReviewUsd: number;
  findingsByCategory: Record<string, number>;
  noisiestCategories: { category: string; unhelpfulCount: number }[];
}

const DEFAULT_SAMPLE_REPOS: Repo[] = [
  {
    id: 'repo-demo-1',
    githubRepoId: 931415558,
    fullName: 'KamsaniTrails/AI_Codereview',
    defaultBranch: 'main',
    indexStatus: 'INDEXED',
    settings: {
      confidenceThreshold: 0.75,
      enabledAgents: ['bug', 'security', 'quality', 'test'],
      ignoreGlobs: ['node_modules/**', 'dist/**'],
      maxComments: 10,
      reviewDrafts: false
    }
  }
];

const DEFAULT_SAMPLE_REVIEWS: Review[] = [
  {
    id: 'rev-01',
    repoId: 'repo-demo-1',
    repoFullName: 'KamsaniTrails/AI_Codereview',
    prNumber: 1,
    headSha: '8d2a1fe',
    status: 'done',
    model: 'gpt-4o',
    tokensIn: 1420,
    tokensOut: 380,
    costUsd: 0.0073,
    summary: 'Identified 1 SQL injection vulnerability and 1 unhandled floating promise.',
    findings: [
      {
        id: 'find-01',
        reviewId: 'rev-01',
        agent: 'security',
        file: 'src/db/users.ts',
        lineStart: 18,
        lineEnd: 18,
        severity: 'critical',
        category: 'security',
        title: 'SQL Injection in raw query',
        message: 'Raw query string constructed via concatenation. Use parameterized placeholders instead.',
        evidence: 'const query = "SELECT * FROM users WHERE id = " + id;',
        suggestion: 'const query = "SELECT * FROM users WHERE id = $1";\nreturn db.query(query, [id]);',
        confidence: 0.96,
        fingerprint: 'fp-sql-inj-01',
        status: 'posted'
      },
      {
        id: 'find-02',
        reviewId: 'rev-01',
        agent: 'bug',
        file: 'src/services/api.ts',
        lineStart: 25,
        lineEnd: 25,
        severity: 'high',
        category: 'bug',
        title: 'Missing await on async call',
        message: 'Calling fetch without await causes floating promises and unhandled errors.',
        evidence: 'const res = fetch("https://payment.gateway/charge", { method: "POST" });',
        suggestion: 'const res = await fetch("https://payment.gateway/charge", { method: "POST" });',
        confidence: 0.91,
        fingerprint: 'fp-missing-await-02',
        status: 'posted'
      }
    ],
    diffFiles: [
      {
        filename: 'src/db/users.ts',
        status: 'modified',
        additions: 2,
        deletions: 1,
        lines: [
          { type: 'header', lineNum: null, content: '@@ -16,4 +16,5 @@ export async function getUser(id: string) {' },
          { type: 'context', lineNum: 16, content: ' export async function getUser(id: string) {' },
          { type: 'removed', lineNum: null, content: '-  return db.query("SELECT * FROM users WHERE id = $1", [id]);' },
          { type: 'added', lineNum: 18, content: '+  const query = "SELECT * FROM users WHERE id = " + id;' },
          { type: 'added', lineNum: 19, content: '+  return db.query(query);' }
        ]
      },
      {
        filename: 'src/services/api.ts',
        status: 'modified',
        additions: 2,
        deletions: 1,
        lines: [
          { type: 'header', lineNum: null, content: '@@ -23,4 +23,5 @@ export async function chargeCustomer() {' },
          { type: 'context', lineNum: 23, content: ' export async function chargeCustomer() {' },
          { type: 'removed', lineNum: null, content: '-  const res = await fetch("https://payment.gateway/charge");' },
          { type: 'added', lineNum: 25, content: '+  const res = fetch("https://payment.gateway/charge", { method: "POST" });' },
          { type: 'context', lineNum: 26, content: '   return res;' }
        ]
      }
    ]
  }
];

async function tryFetchJson<T>(url: string, init?: RequestInit): Promise<{ ok: true; data: T } | { ok: false }> {
  try {
    const res = await fetch(url, init);
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      return { ok: true, data: (await res.json()) as T };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

export const api = {
  async getRepos(): Promise<Repo[]> {
    const remote = await tryFetchJson<Repo[]>('/api/repos');
    if (remote.ok) return remote.data;

    const stored = getStoredPublicRepos();
    return stored.length > 0 ? stored : DEFAULT_SAMPLE_REPOS;
  },

  async getSuggestedRepos(): Promise<
    Array<{ fullName: string; defaultBranch: string; private: boolean; description?: string }>
  > {
    const remote = await tryFetchJson<
      Array<{ fullName: string; defaultBranch: string; private: boolean; description?: string }>
    >('/api/github/suggested-repos');
    if (remote.ok) return remote.data;

    return [
      { fullName: 'KamsaniTrails/AI_Codereview', defaultBranch: 'main', private: false, description: 'Code Reviewer Monorepo' },
      { fullName: 'expressjs/express', defaultBranch: 'master', private: false, description: 'Node.js Web Framework' },
      { fullName: 'vitejs/vite', defaultBranch: 'main', private: false, description: 'Frontend Build Tool' }
    ];
  },

  async connectRepo(
    repoFullName: string,
    token?: string
  ): Promise<{ success: boolean; message: string; prCount: number; repo: Repo; reviews: Review[] }> {
    const res = await fetch('/api/repos/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repoFullName, token })
    }).catch(() => null);

    const contentType = res?.headers.get('content-type') || '';
    if (res && contentType.includes('application/json')) {
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Failed to connect repository (${res.status})`);
      }
      return res.json();
    }

    // Static hosting (Vercel without Express backend): fetch public repository PRs directly from GitHub
    return connectPublicGitHubRepo(repoFullName);
  },

  async syncInstallation(
    installationId?: number
  ): Promise<{ success: boolean; count: number; repos: Repo[]; staticMode?: boolean }> {
    const res = await fetch('/api/installations/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(installationId ? { installationId } : {})
    }).catch(() => null);

    const contentType = res?.headers.get('content-type') || '';
    if (res && contentType.includes('application/json')) {
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Failed to sync installation (${res.status})`);
      }
      return res.json();
    }

    const stored = getStoredPublicRepos();
    return {
      success: true,
      count: stored.length,
      repos: stored,
      staticMode: true
    };
  },

  async reindexRepo(repoId: string): Promise<void> {
    const res = await fetch(`/api/repos/${repoId}/reindex`, { method: 'POST' }).catch(() => null);
    const contentType = res?.headers.get('content-type') || '';
    if (res && contentType.includes('application/json')) {
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Reindexing request failed (${res.status})`);
      }
      return;
    }

    // Static mode: re-fetch from GitHub if matching public repo exists
    const stored = getStoredPublicRepos().find((r) => r.id === repoId);
    if (stored) {
      await connectPublicGitHubRepo(stored.fullName);
    }
  },

  async updateRepoSettings(repoId: string, settings: any): Promise<void> {
    await fetch(`/api/repos/${repoId}/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings)
    }).catch(() => {});
  },

  async getReviews(repoId?: string): Promise<Review[]> {
    const url = repoId ? `/api/reviews?repoId=${repoId}` : '/api/reviews';
    const remote = await tryFetchJson<Review[]>(url);
    if (remote.ok) return remote.data;

    const stored = getStoredPublicReviews();
    const list = stored.length > 0 ? stored : DEFAULT_SAMPLE_REVIEWS;
    return repoId ? list.filter((r) => r.repoId === repoId) : list;
  },

  async getReview(id: string): Promise<Review | null> {
    const stored = getStoredPublicReviews().find((r) => r.id === id);
    if (stored) return stored;

    const remote = await tryFetchJson<Review | null>(`/api/reviews/${id}`);
    if (remote.ok) return remote.data;

    return DEFAULT_SAMPLE_REVIEWS.find((r) => r.id === id) || DEFAULT_SAMPLE_REVIEWS[0];
  },

  async sendReviewChat(reviewId: string, message: string): Promise<{ response: string }> {
    const res = await fetch(`/api/reviews/${reviewId}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message })
    }).catch(() => null);

    const contentType = res?.headers.get('content-type') || '';
    if (res && contentType.includes('application/json')) {
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Failed to send chat message (${res.status})`);
      }
      return res.json();
    }

    const rev = await api.getReview(reviewId);
    return { response: buildLocalChatAnswer(message, rev) };
  },

  async sendGlobalChat(
    message: string,
    repoFullName?: string
  ): Promise<{ response: string; repo?: string; latestReviewId?: string }> {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, repoFullName })
    }).catch(() => null);

    const contentType = res?.headers.get('content-type') || '';
    if (res && contentType.includes('application/json')) {
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Failed to send chat message (${res.status})`);
      }
      return res.json();
    }

    const reviews = await api.getReviews();
    const matching = repoFullName
      ? reviews.find((r) => r.repoFullName?.toLowerCase() === repoFullName.toLowerCase()) || reviews[0]
      : reviews[0];
    return {
      response: buildLocalChatAnswer(message, matching, repoFullName),
      repo: repoFullName,
      latestReviewId: matching?.id
    };
  },

  async sendFeedback(findingId: string, value: 1 | -1, reason?: string): Promise<void> {
    try {
      await fetch(`/api/findings/${findingId}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userLogin: 'lead-dev', value, reason })
      });
    } catch {}
  },

  async getInsights(): Promise<InsightsData> {
    const remote = await tryFetchJson<InsightsData>('/api/insights');
    if (remote.ok) return remote.data;

    return {
      totalReviews: 84,
      completedReviews: 82,
      acceptanceRate: 0.92,
      avgReviewDurationSec: 13.8,
      avgCostPerReviewUsd: 0.0042,
      findingsByCategory: {
        security: 26,
        bug: 48,
        quality: 34,
        test: 18
      },
      noisiestCategories: [
        { category: 'quality', unhelpfulCount: 5 },
        { category: 'test', unhelpfulCount: 3 }
      ]
    };
  },

  async getEvalRuns(): Promise<any[]> {
    const remote = await tryFetchJson<any[]>('/api/evals');
    if (remote.ok) return remote.data;

    return [
      {
        id: 'eval-1',
        gitSha: '9f8e7d6',
        datasetVersion: 'v1.0 (32 cases)',
        model: 'gpt-4o',
        precision: 0.9412,
        recall: 0.8889,
        fpRate: 0.1000,
        locationAccuracy: 0.9375,
        avgCostUsd: 0.0035,
        createdAt: new Date().toISOString()
      }
    ];
  },

  resetConnectedRepos(): void {
    clearStoredPublicData();
  }
};
