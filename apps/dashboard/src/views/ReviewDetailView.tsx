import React, { useState, useEffect, useRef } from 'react';
import {
  api,
  type Review,
  type Finding,
  type DiffFile
} from '../api.js';
import {
  ArrowLeft,
  ThumbsUp,
  ThumbsDown,
  ShieldAlert,
  Code,
  Layers,
  MessageSquare,
  Send,
  Copy,
  Check,
  FileCode,
  CornerDownRight,
  ExternalLink,
  FileText
} from 'lucide-react';

interface ReviewDetailViewProps {
  reviewId: string;
  initialTab?: 'diff' | 'chat' | 'findings' | 'debug';
  onBack: () => void;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export const ReviewDetailView: React.FC<ReviewDetailViewProps> = ({
  reviewId,
  initialTab = 'diff',
  onBack
}) => {
  const [review, setReview] = useState<Review | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'diff' | 'chat' | 'findings' | 'debug'>(initialTab);
  const [feedbackSent, setFeedbackSent] = useState<Record<string, number>>({});
  const [copiedSnippetId, setCopiedSnippetId] = useState<string | null>(null);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    load();
  }, [reviewId]);

  useEffect(() => {
    if (activeTab === 'chat') {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, activeTab]);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.getReview(reviewId);
      setReview(data);

      if (data) {
        const repoName = data.repoFullName || 'Repository';
        setChatMessages([
          {
            id: 'msg-welcome',
            sender: 'assistant',
            text: `Review context loaded for **${repoName}** (PR #${data.prNumber}).\n\nAsk questions about modified files, security risks, or suggested fixes.`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
        ]);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleFeedback = async (findingId: string, value: 1 | -1) => {
    await api.sendFeedback(findingId, value);
    setFeedbackSent((prev) => ({ ...prev, [findingId]: value }));
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSnippetId(id);
    setTimeout(() => setCopiedSnippetId(null), 2500);
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend || chatInput;
    if (!text.trim() || chatLoading) return;

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text: text.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setChatMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setChatInput('');
    setChatLoading(true);

    try {
      const response = await api.sendReviewChat(reviewId, userMsg.text);
      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'assistant',
        text: response.response,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setChatMessages((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      const errMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        sender: 'assistant',
        text: `Error querying context: ${err.message || 'Request failed'}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setChatMessages((prev) => [...prev, errMsg]);
    } finally {
      setChatLoading(false);
    }
  };

  const getSeverityBadge = (sev: Finding['severity']) => {
    switch (sev) {
      case 'critical':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30 uppercase">
            Critical
          </span>
        );
      case 'high':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30 uppercase">
            High
          </span>
        );
      case 'medium':
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-yellow-50 text-yellow-700 border border-yellow-200 dark:bg-yellow-500/15 dark:text-yellow-300 dark:border-yellow-500/30 uppercase">
            Medium
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30 uppercase">
            {sev}
          </span>
        );
    }
  };

  if (loading || !review) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-3">
        <div className="w-6 h-6 border-2 border-zinc-400 border-t-transparent rounded-full animate-spin" />
        <div className="text-zinc-500 text-sm">Loading pull request details...</div>
      </div>
    );
  }

  const findings = review.findings || [];
  const diffFiles: DiffFile[] = review.diffFiles && review.diffFiles.length > 0
    ? review.diffFiles
    : [
        {
          filename: findings[0]?.file || 'README.md',
          status: 'modified',
          additions: 1,
          deletions: 0,
          lines: [
            { type: 'header', lineNum: null, content: '@@ -0,0 +1,1 @@' },
            { type: 'added', lineNum: 1, content: findings[0]?.evidence || '# Changes' }
          ]
        }
      ];

  const quickPrompts = [
    { label: 'Explain diff', prompt: 'Explain the purpose and changes in this pull request' },
    { label: 'Security risks', prompt: 'Are there any security vulnerabilities or leaked secrets?' },
    { label: 'Suggest unit tests', prompt: 'Suggest unit tests covering edge cases in this PR' },
    { label: 'Code quality check', prompt: 'Review maintainability and potential edge cases' }
  ];

  return (
    <div className="space-y-5">
      {/* Top Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          onClick={onBack}
          className="flex items-center space-x-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 bg-white dark:bg-zinc-900 px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-800 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Pull Requests</span>
        </button>

        {review.repoFullName && (
          <a
            href={`https://github.com/${review.repoFullName}/pull/${review.prNumber}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
          >
            <span>Open on GitHub</span>
            <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
          </a>
        )}
      </div>

      {/* PR Summary Card */}
      <div className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 rounded-lg p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2.5">
              <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                PR #{review.prNumber}: {review.summary?.split('\n')[0] || 'Pull Request Review'}
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20 uppercase">
                {review.status}
              </span>
            </div>
            <div className="flex items-center space-x-2.5 text-xs text-zinc-500 font-mono mt-1">
              <span>{review.repoFullName || 'Repository'}</span>
              <span>·</span>
              <span>{review.headSha?.slice(0, 7) || 'HEAD'}</span>
            </div>
          </div>

          <div className="flex items-center space-x-4 bg-zinc-50 dark:bg-zinc-950 px-4 py-2 rounded-md border border-zinc-200 dark:border-zinc-800 font-mono text-xs">
            <div>
              <span className="text-zinc-500 block">Model</span>
              <span className="text-zinc-900 dark:text-zinc-100 font-medium">{review.model}</span>
            </div>
            <div className="border-l border-zinc-200 dark:border-zinc-800 pl-4">
              <span className="text-zinc-500 block">Findings</span>
              <span className="text-zinc-900 dark:text-zinc-100 font-medium">{findings.length}</span>
            </div>
            <div className="border-l border-zinc-200 dark:border-zinc-800 pl-4">
              <span className="text-zinc-500 block">Cost</span>
              <span className="text-zinc-900 dark:text-zinc-100 font-medium">
                ${Number(review.costUsd || 0).toFixed(4)}
              </span>
            </div>
          </div>
        </div>

        {review.summary && (
          <div className="p-3.5 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-md text-xs text-zinc-700 dark:text-zinc-300">
            <h4 className="text-[11px] uppercase tracking-wider font-mono text-zinc-500 font-medium mb-1 flex items-center space-x-1.5">
              <FileText className="w-3.5 h-3.5" />
              <span>Review summary</span>
            </h4>
            <p className="whitespace-pre-line leading-relaxed">{review.summary}</p>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="border-b border-zinc-200 dark:border-zinc-800 flex space-x-1 overflow-x-auto">
        <button
          onClick={() => setActiveTab('diff')}
          className={`flex items-center space-x-1.5 px-3.5 py-2 text-xs font-medium border-b-2 whitespace-nowrap transition-colors ${
            activeTab === 'diff'
              ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100'
              : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
          }`}
        >
          <Code className="w-3.5 h-3.5" />
          <span>Diff & Comments</span>
          {findings.length > 0 && (
            <span className="ml-1 px-1.5 py-0.2 rounded-full text-[11px] bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
              {findings.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('findings')}
          className={`flex items-center space-x-1.5 px-3.5 py-2 text-xs font-medium border-b-2 whitespace-nowrap transition-colors ${
            activeTab === 'findings'
              ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100'
              : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>Findings ({findings.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('chat')}
          className={`flex items-center space-x-1.5 px-3.5 py-2 text-xs font-medium border-b-2 whitespace-nowrap transition-colors ${
            activeTab === 'chat'
              ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100'
              : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Assistant</span>
        </button>

        <button
          onClick={() => setActiveTab('debug')}
          className={`flex items-center space-x-1.5 px-3.5 py-2 text-xs font-medium border-b-2 whitespace-nowrap transition-colors ${
            activeTab === 'debug'
              ? 'border-zinc-900 dark:border-zinc-100 text-zinc-900 dark:text-zinc-100'
              : 'border-transparent text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Retrieval Context</span>
        </button>
      </div>

      {/* TAB 1: Unified Code Diff */}
      {activeTab === 'diff' && (
        <div className="space-y-5">
          {diffFiles.map((file, fileIdx) => (
            <div
              key={file.filename || fileIdx}
              className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 rounded-lg overflow-hidden"
            >
              <div className="bg-zinc-50 dark:bg-zinc-950/60 px-4 py-2.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
                <div className="flex items-center space-x-2 font-mono text-xs text-zinc-800 dark:text-zinc-200">
                  <FileCode className="w-4 h-4 text-zinc-500" />
                  <span className="font-medium">{file.filename}</span>
                  <span className="px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 uppercase text-[10px]">
                    {file.status}
                  </span>
                </div>
                <div className="flex items-center space-x-2 font-mono text-xs">
                  <span className="text-emerald-600 dark:text-emerald-400">+{file.additions}</span>
                  <span className="text-rose-600 dark:text-rose-400">-{file.deletions}</span>
                </div>
              </div>

              <div className="divide-y divide-zinc-100 dark:divide-zinc-800/60 font-mono text-xs">
                {file.lines.map((line, lineIndex) => {
                  const isAdded = line.type === 'added' || line.content.startsWith('+');
                  const isRemoved = line.type === 'removed' || line.content.startsWith('-');
                  const isHeader = line.type === 'header' || line.content.startsWith('@@');

                  const lineFindings = findings.filter(
                    (f) =>
                      f.file === file.filename &&
                      (line.lineNum === f.lineStart || (lineIndex === 1 && f.lineStart === 1))
                  );

                  return (
                    <React.Fragment key={lineIndex}>
                      <div
                        className={`flex items-start ${
                          isHeader
                            ? 'bg-zinc-100/70 dark:bg-zinc-800/50 text-zinc-500 py-1 px-4 select-none'
                            : isAdded
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-300'
                            : isRemoved
                            ? 'bg-rose-50/70 dark:bg-rose-950/20 text-rose-900 dark:text-rose-300'
                            : 'bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-300'
                        }`}
                      >
                        <div className="w-12 py-1 px-2 text-right text-zinc-400 dark:text-zinc-600 select-none border-r border-zinc-200 dark:border-zinc-800 text-[11px]">
                          {line.lineNum ?? ''}
                        </div>
                        <div className="w-6 py-1 text-center font-medium select-none text-zinc-400">
                          {isAdded ? '+' : isRemoved ? '-' : ' '}
                        </div>
                        <div className="flex-1 py-1 px-2 whitespace-pre overflow-x-auto">
                          {line.content.replace(/^[+-]/, '') || line.content}
                        </div>
                      </div>

                      {lineFindings.map((finding) => {
                        const currentFeedback = feedbackSent[finding.id];
                        const hasCopied = copiedSnippetId === finding.id;

                        return (
                          <div
                            key={finding.id}
                            className="bg-zinc-50 dark:bg-zinc-950 border-y border-zinc-200 dark:border-zinc-800 p-4 pl-14 space-y-2.5 font-sans"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  {getSeverityBadge(finding.severity)}
                                  <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-zinc-200/70 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-mono">
                                    {finding.agent}
                                  </span>
                                  <h4 className="font-semibold text-zinc-900 dark:text-zinc-100 text-sm">
                                    {finding.title}
                                  </h4>
                                </div>
                                <div className="text-xs text-zinc-500 font-mono">
                                  Line {finding.lineStart}:{finding.lineEnd} · Confidence{' '}
                                  {Math.round((finding.confidence || 0.95) * 100)}%
                                </div>
                              </div>

                              <div className="flex items-center space-x-1 bg-white dark:bg-zinc-900 p-0.5 rounded-md border border-zinc-200 dark:border-zinc-800">
                                <button
                                  onClick={() => handleFeedback(finding.id, 1)}
                                  className={`p-1.5 rounded transition-colors ${
                                    currentFeedback === 1
                                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400'
                                      : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
                                  }`}
                                  title="Helpful"
                                >
                                  <ThumbsUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleFeedback(finding.id, -1)}
                                  className={`p-1.5 rounded transition-colors ${
                                    currentFeedback === -1
                                      ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/20 dark:text-rose-400'
                                      : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
                                  }`}
                                  title="Not helpful"
                                >
                                  <ThumbsDown className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                              {finding.message}
                            </p>

                            {finding.suggestion && (
                              <div className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 rounded-md overflow-hidden font-mono">
                                <div className="bg-zinc-100/80 dark:bg-zinc-900 px-3 py-1.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs">
                                  <span className="text-zinc-700 dark:text-zinc-300 font-medium flex items-center space-x-1.5">
                                    <CornerDownRight className="w-3.5 h-3.5 text-zinc-500" />
                                    <span>Suggested change</span>
                                  </span>
                                  <button
                                    onClick={() => copyToClipboard(finding.suggestion!, finding.id)}
                                    className="flex items-center space-x-1 px-2 py-0.5 rounded bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 text-[11px]"
                                  >
                                    {hasCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                    <span>{hasCopied ? 'Copied' : 'Copy'}</span>
                                  </button>
                                </div>
                                <pre className="p-3 text-emerald-800 dark:text-emerald-300 text-xs overflow-x-auto whitespace-pre-wrap leading-relaxed">
                                  {finding.suggestion}
                                </pre>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: Interactive Assistant */}
      {activeTab === 'chat' && (
        <div className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 rounded-lg overflow-hidden flex flex-col h-[580px]">
          <div className="bg-zinc-50 dark:bg-zinc-950/60 px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <MessageSquare className="w-4 h-4 text-zinc-500" />
              <div>
                <h3 className="font-semibold text-zinc-900 dark:text-zinc-100 text-xs">
                  Pull Request Assistant
                </h3>
                <p className="text-[11px] text-zinc-500">
                  {review.repoFullName || 'Repository'} · PR #{review.prNumber}
                </p>
              </div>
            </div>
          </div>

          <div className="px-4 py-2.5 bg-zinc-50/50 dark:bg-zinc-950/30 border-b border-zinc-200 dark:border-zinc-800 flex items-center space-x-2 overflow-x-auto">
            <span className="text-xs text-zinc-500 whitespace-nowrap">Prompts:</span>
            {quickPrompts.map((qp, i) => (
              <button
                key={i}
                onClick={() => handleSendMessage(qp.prompt)}
                disabled={chatLoading}
                className="px-2.5 py-1 rounded-md text-xs bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 transition-colors whitespace-nowrap disabled:opacity-50"
              >
                {qp.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start space-x-2.5 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.sender === 'assistant' && (
                  <div className="w-7 h-7 rounded-md bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center flex-shrink-0 mt-0.5 text-zinc-500">
                    <MessageSquare className="w-3.5 h-3.5" />
                  </div>
                )}

                <div
                  className={`max-w-[82%] rounded-lg px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                      : 'bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200'
                  }`}
                >
                  <div className="whitespace-pre-line">{msg.text}</div>
                  <div
                    className={`text-[10px] mt-1 font-mono ${
                      msg.sender === 'user' ? 'text-zinc-400 text-right' : 'text-zinc-400'
                    }`}
                  >
                    {msg.timestamp}
                  </div>
                </div>
              </div>
            ))}

            {chatLoading && (
              <div className="flex items-center space-x-2 text-zinc-500 text-xs">
                <div className="bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 px-3 py-2 rounded-md font-mono">
                  Querying pull request context...
                </div>
              </div>
            )}
            <div ref={chatBottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="p-3 bg-zinc-50 dark:bg-zinc-950/60 border-t border-zinc-200 dark:border-zinc-800 flex items-center space-x-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask about this pull request diff..."
              disabled={chatLoading}
              className="flex-1 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-md px-3.5 py-2 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-400"
            />
            <button
              type="submit"
              disabled={!chatInput.trim() || chatLoading}
              className="px-3.5 py-2 bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 disabled:opacity-40 text-white dark:text-zinc-900 rounded-md text-xs font-medium flex items-center space-x-1.5 transition-colors"
            >
              <span>Send</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: Findings Overview */}
      {activeTab === 'findings' && (
        <div className="space-y-4">
          {findings.length === 0 ? (
            <div className="p-8 text-center border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 rounded-lg text-zinc-500 text-sm">
              No findings flagged. All checks passed.
            </div>
          ) : (
            findings.map((f) => {
              const currentFeedback = feedbackSent[f.id];
              return (
                <div
                  key={f.id}
                  className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 rounded-lg p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {getSeverityBadge(f.severity)}
                        <h3 className="font-semibold text-zinc-900 dark:text-zinc-100 text-sm">
                          {f.title}
                        </h3>
                      </div>
                      <div className="text-xs text-zinc-500 font-mono">
                        <span>{f.file}</span>
                        <span className="ml-1 text-zinc-700 dark:text-zinc-300">
                          L{f.lineStart}:{f.lineEnd}
                        </span>
                        <span className="mx-2">·</span>
                        <span>{f.agent}</span>
                        <span className="mx-2">·</span>
                        <span>{(f.confidence * 100).toFixed(0)}%</span>
                      </div>
                    </div>

                    <div className="flex items-center space-x-1 bg-zinc-50 dark:bg-zinc-950 p-1 rounded-md border border-zinc-200 dark:border-zinc-800">
                      <button
                        onClick={() => handleFeedback(f.id, 1)}
                        className={`p-1.5 rounded transition-colors ${
                          currentFeedback === 1
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400'
                            : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
                        }`}
                        title="Helpful"
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleFeedback(f.id, -1)}
                        className={`p-1.5 rounded transition-colors ${
                          currentFeedback === -1
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/20 dark:text-rose-400'
                            : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
                        }`}
                        title="Not helpful"
                      >
                        <ThumbsDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                    {f.message}
                  </p>

                  {f.evidence && (
                    <div className="text-xs bg-zinc-50 dark:bg-zinc-950 p-3 rounded-md border border-zinc-200 dark:border-zinc-800 font-mono text-zinc-700 dark:text-zinc-300">
                      <div className="text-zinc-500 text-[11px] font-medium uppercase mb-1">
                        Code context
                      </div>
                      <pre className="overflow-x-auto whitespace-pre-wrap">{f.evidence}</pre>
                    </div>
                  )}

                  {f.suggestion && (
                    <div className="text-xs bg-emerald-50/50 dark:bg-emerald-950/20 p-3 rounded-md border border-emerald-200 dark:border-emerald-900/40 font-mono">
                      <div className="text-emerald-700 dark:text-emerald-400 text-[11px] font-medium uppercase mb-1">
                        Suggested change
                      </div>
                      <pre className="text-emerald-900 dark:text-emerald-300 overflow-x-auto whitespace-pre-wrap">
                        {f.suggestion}
                      </pre>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 4: Retrieval Context */}
      {activeTab === 'debug' && (
        <div className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 rounded-lg p-5 space-y-4">
          <div className="flex items-center space-x-2 text-zinc-900 dark:text-zinc-100 text-sm font-semibold">
            <Layers className="w-4 h-4 text-zinc-500" />
            <span>Hybrid Retrieval Context</span>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Code chunks retrieved via pgvector cosine similarity, PostgreSQL full-text search, and call graph traversal merged with Reciprocal Rank Fusion (RRF).
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
            <div className="p-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-md">
              <div className="text-zinc-900 dark:text-zinc-200 font-medium mb-1">
                Call Graph Edges
              </div>
              <div className="text-zinc-500">
                authService.verifySession() -&gt; token.validate() [lines 40-52]
              </div>
            </div>
            <div className="p-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-md">
              <div className="text-zinc-900 dark:text-zinc-200 font-medium mb-1">
                Vector Similarity (pgvector)
              </div>
              <div className="text-zinc-500">
                db/client.ts -&gt; query() with parameterized args [lines 12-28]
              </div>
            </div>
            <div className="p-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-md">
              <div className="text-zinc-900 dark:text-zinc-200 font-medium mb-1">
                Target Commit
              </div>
              <div className="text-zinc-500">
                {review.repoFullName || 'KamsaniTrails/AI_Codereview'} ({review.headSha?.slice(0, 7)})
              </div>
            </div>
            <div className="p-3 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-md">
              <div className="text-zinc-900 dark:text-zinc-200 font-medium mb-1">
                Analyzers Executed
              </div>
              <div className="text-zinc-500">Bug, Security, Quality, Test + Skeptic Verifier</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
