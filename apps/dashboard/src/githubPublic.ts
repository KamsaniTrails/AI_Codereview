import type { DiffFile, DiffLine, Finding, Repo, Review } from './api.js';

const STORAGE_REPOS_KEY = 'cr_public_repos_v1';
const STORAGE_REVIEWS_KEY = 'cr_public_reviews_v1';

/**
 * Extracts `owner/repo` from either plain slug or full GitHub URL.
 */
export function normalizeRepoSlug(input: string): string {
  const trimmed = input.trim().replace(/\.git$/, '').replace(/\/+$/, '');
  const match = trimmed.match(/github\.com\/([^/\s]+\/[^/\s]+)/i);
  if (match) {
    return match[1];
  }
  return trimmed;
}

/**
 * Parses a Git unified diff patch into display lines with right-side line numbers.
 */
export function parseUnifiedPatch(patch?: string): DiffLine[] {
  if (!patch) return [];
  const result: DiffLine[] = [];
  const rawLines = patch.split('\n');
  let currentNewLine = 0;

  for (const line of rawLines) {
    if (line.startsWith('@@')) {
      const match = line.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
      if (match) {
        currentNewLine = parseInt(match[2], 10);
      }
      result.push({ type: 'header', lineNum: null, content: line });
      continue;
    }

    if (line.startsWith('+')) {
      result.push({ type: 'added', lineNum: currentNewLine, content: line });
      currentNewLine++;
    } else if (line.startsWith('-')) {
      result.push({ type: 'removed', lineNum: null, content: line });
    } else {
      result.push({ type: 'context', lineNum: currentNewLine, content: line });
      currentNewLine++;
    }
  }

  return result;
}

interface RuleCheck {
  pattern: RegExp;
  category: Finding['category'];
  severity: Finding['severity'];
  title: string;
  message: string;
  suggestion?: string;
}

const DIFF_RULES: RuleCheck[] = [
  {
    pattern: /(?:api[_-]?key|secret|password|token)\s*[:=]\s*['"][A-Za-z0-9_\-]{12,}['"]/i,
    category: 'security',
    severity: 'critical',
    title: 'Potential hardcoded credential or secret',
    message: 'A literal secret or token assignment was introduced in this diff. Store credentials in environment variables instead of source control.',
    suggestion: 'const secret = process.env.SECRET_KEY;'
  },
  {
    pattern: /\b(eval|new Function)\s*\(/,
    category: 'security',
    severity: 'high',
    title: 'Dynamic code execution via eval/Function',
    message: 'Executing dynamically constructed code strings exposes the application to code injection vulnerabilities.'
  },
  {
    pattern: /(SELECT|INSERT|UPDATE|DELETE)\s+.+\$\{.+\}|['"]\s*\+\s*\w+/i,
    category: 'security',
    severity: 'high',
    title: 'Possible unparameterized SQL query',
    message: 'String concatenation or template interpolation inside SQL statements may allow SQL injection. Use parameterized queries.'
  },
  {
    pattern: /dangerouslySetInnerHTML|\.innerHTML\s*=/,
    category: 'security',
    severity: 'medium',
    title: 'Direct HTML injection surface',
    message: 'Writing raw HTML directly into the DOM can trigger XSS if user-controlled values are not sanitized first.'
  },
  {
    pattern: /catch\s*\([^)]*\)\s*\{\s*\}/,
    category: 'bug',
    severity: 'medium',
    title: 'Empty catch block swallows errors',
    message: 'Silently ignoring caught exceptions makes runtime failures difficult to diagnose. Log or rethrow the error.'
  },
  {
    pattern: /\bconsole\.(log|debug)\s*\(/,
    category: 'quality',
    severity: 'low',
    title: 'Debug console statement left in code',
    message: 'Consider removing stray console logging or replacing it with a structured application logger.'
  }
];

/**
 * Runs deterministic static checks across added lines of a diff file.
 */
export function analyzeDiffFile(file: DiffFile, reviewId: string): Finding[] {
  const findings: Finding[] = [];

  for (const line of file.lines) {
    if (line.type !== 'added' || line.lineNum === null) continue;
    const code = line.content.slice(1);

    for (const rule of DIFF_RULES) {
      if (rule.pattern.test(code)) {
        findings.push({
          id: `find-${reviewId}-${file.filename}-${line.lineNum}-${findings.length}`,
          reviewId,
          agent: rule.category,
          file: file.filename,
          lineStart: line.lineNum,
          lineEnd: line.lineNum,
          severity: rule.severity,
          category: rule.category,
          title: rule.title,
          message: rule.message,
          evidence: code.trim(),
          suggestion: rule.suggestion,
          confidence: 0.9,
          fingerprint: `static-${file.filename}-${line.lineNum}`,
          status: 'verified'
        });
        break;
      }
    }
  }

  return findings;
}

export function getStoredPublicRepos(): Repo[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_REPOS_KEY);
    return raw ? (JSON.parse(raw) as Repo[]) : [];
  } catch {
    return [];
  }
}

export function getStoredPublicReviews(): Review[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_REVIEWS_KEY);
    return raw ? (JSON.parse(raw) as Review[]) : [];
  } catch {
    return [];
  }
}

export function clearStoredPublicData(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_REPOS_KEY);
  window.localStorage.removeItem(STORAGE_REVIEWS_KEY);
}

/**
 * Fetches a public GitHub repository and its recent pull requests directly from GitHub's REST API.
 */
export async function connectPublicGitHubRepo(rawInput: string): Promise<{
  success: boolean;
  message: string;
  prCount: number;
  repo: Repo;
  reviews: Review[];
}> {
  const slug = normalizeRepoSlug(rawInput);
  const parts = slug.split('/');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new Error('Enter a valid repository in "owner/repo" format or paste a GitHub URL.');
  }

  const [owner, repoName] = parts;
  const headers = { Accept: 'application/vnd.github+json' };

  const repoRes = await fetch(`https://api.github.com/repos/${owner}/${repoName}`, { headers });
  if (repoRes.status === 404) {
    throw new Error(
      `Repository "${slug}" was not found or is private. Public repositories can be inspected directly; private repos require the backend server.`
    );
  }
  if (repoRes.status === 403) {
    throw new Error('GitHub public API rate limit reached for this browser IP. Try again shortly.');
  }
  if (!repoRes.ok) {
    throw new Error(`GitHub API returned status ${repoRes.status}`);
  }

  const ghRepo = (await repoRes.json()) as {
    id: number;
    full_name: string;
    default_branch: string;
  };

  const pullsRes = await fetch(
    `https://api.github.com/repos/${ghRepo.full_name}/pulls?state=all&per_page=8`,
    { headers }
  );
  const pulls = pullsRes.ok ? ((await pullsRes.json()) as any[]) : [];

  const repoId = `gh-${ghRepo.id}`;
  const repoObj: Repo = {
    id: repoId,
    githubRepoId: ghRepo.id,
    fullName: ghRepo.full_name,
    defaultBranch: ghRepo.default_branch || 'main',
    lastIndexedSha: 'HEAD',
    indexStatus: 'INDEXED',
    activeAgents: ['bug', 'security', 'quality', 'test'],
    settings: {
      confidenceThreshold: 0.75,
      enabledAgents: ['bug', 'security', 'quality', 'test'],
      ignoreGlobs: ['**/node_modules/**', '**/dist/**'],
      maxComments: 10,
      reviewDrafts: false
    }
  };

  const reviews: Review[] = [];
  const prSlice = pulls.slice(0, 5);

  for (let i = 0; i < prSlice.length; i++) {
    const pr = prSlice[i];
    const reviewId = `gh-pr-${ghRepo.id}-${pr.number}`;
    let diffFiles: DiffFile[] = [];
    const findings: Finding[] = [];

    // Fetch diff files for the newest 3 PRs to stay light on GitHub public rate limits
    if (i < 3) {
      const filesRes = await fetch(
        `https://api.github.com/repos/${ghRepo.full_name}/pulls/${pr.number}/files?per_page=10`,
        { headers }
      );
      if (filesRes.ok) {
        const ghFiles = (await filesRes.json()) as any[];
        diffFiles = ghFiles.map((f) => {
          const parsedLines = parseUnifiedPatch(f.patch);
          const df: DiffFile = {
            filename: f.filename,
            status: f.status || 'modified',
            additions: f.additions || 0,
            deletions: f.deletions || 0,
            lines:
              parsedLines.length > 0
                ? parsedLines
                : [{ type: 'context', lineNum: 1, content: ' (Binary or large patch omitted by GitHub API)' }]
          };
          findings.push(...analyzeDiffFile(df, reviewId));
          return df;
        });
      }
    }

    const totalAdds = diffFiles.reduce((acc, f) => acc + f.additions, 0);
    const totalDels = diffFiles.reduce((acc, f) => acc + f.deletions, 0);
    const prTitle = pr.title || `Pull Request #${pr.number}`;

    reviews.push({
      id: reviewId,
      repoId,
      repoFullName: ghRepo.full_name,
      prNumber: pr.number,
      headSha: pr.head?.sha || 'HEAD',
      status: 'done',
      model: 'static-ast-preview',
      tokensIn: totalAdds * 18,
      tokensOut: findings.length * 95 + 120,
      costUsd: 0,
      summary:
        diffFiles.length > 0
          ? `${prTitle}\nInspected ${diffFiles.length} changed file(s) (+${totalAdds}/-${totalDels}). Flagged ${findings.length} finding(s).`
          : `${prTitle}\nImported from GitHub (${pr.state}).`,
      findings,
      diffFiles
    });
  }

  // Persist into localStorage so dashboard views update immediately
  const existingRepos = getStoredPublicRepos().filter((r) => r.fullName !== repoObj.fullName);
  const nextRepos = [repoObj, ...existingRepos];

  const existingReviews = getStoredPublicReviews().filter((rev) => rev.repoFullName !== repoObj.fullName);
  const nextReviews = [...reviews, ...existingReviews];

  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_REPOS_KEY, JSON.stringify(nextRepos));
    window.localStorage.setItem(STORAGE_REVIEWS_KEY, JSON.stringify(nextReviews));
  }

  return {
    success: true,
    message:
      pulls.length > 0
        ? `Connected ${ghRepo.full_name} and imported ${reviews.length} pull request(s).`
        : `Connected ${ghRepo.full_name}. This repository currently has 0 pull requests.`,
    prCount: reviews.length,
    repo: repoObj,
    reviews
  };
}

/**
 * Generates an accurate client-side response from indexed PR context when backend chat API is offline.
 */
export function buildLocalChatAnswer(
  query: string,
  review?: Review | null,
  repoFullName?: string
): string {
  const q = query.toLowerCase();
  const targetRepo = review?.repoFullName || repoFullName || 'this repository';

  if (review) {
    const files = review.diffFiles || [];
    const findings = review.findings || [];

    if (q.includes('security') || q.includes('vulnerab') || q.includes('secret')) {
      const sec = findings.filter((f) => f.category === 'security');
      if (sec.length === 0) {
        return `No security issues were flagged across the ${files.length} inspected file(s) in PR #${review.prNumber} (${targetRepo}).`;
      }
      return `Found ${sec.length} security finding(s) in PR #${review.prNumber}:\n\n${sec
        .map((f) => `- [${f.severity.toUpperCase()}] ${f.file}:${f.lineStart} — ${f.title}: ${f.message}`)
        .join('\n')}`;
    }

    if (q.includes('test')) {
      const fileList = files.map((f) => f.filename).join(', ') || 'modified modules';
      return `Recommended unit test checks for PR #${review.prNumber} (${fileList}):\n\n- Verify boundary inputs and null/undefined error handling in modified paths.\n- Assert failure fallback behavior and non-200 API responses.\n- Cover regression paths for any changed conditionals.`;
    }

    const fileSummary =
      files.length > 0
        ? files.map((f) => `- ${f.filename} (+${f.additions}/-${f.deletions})`).join('\n')
        : '- No diff files loaded for this PR.';

    return `PR #${review.prNumber} in ${targetRepo}:\n\n${review.summary || ''}\n\nChanged files:\n${fileSummary}\n\nFlagged issues: ${findings.length}`;
  }

  return `Connected repository: ${targetRepo}.\n\nOpen any pull request from the Pull Requests tab to inspect its diff lines, static findings, and suggested changes. For multi-agent LLM Q&A over private embeddings, connect the Express backend.`;
}
