import React, { useState, useEffect, useRef } from 'react';
import { api, type Repo } from '../api.js';
import {
  MessageSquare,
  Send,
  Database,
  ArrowRight,
  GitPullRequest
} from 'lucide-react';

interface AskAiViewProps {
  onSelectReview?: (id: string) => void;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  latestReviewId?: string;
}

export const AskAiView: React.FC<AskAiViewProps> = ({ onSelectReview }) => {
  const [repos, setRepos] = useState<Repo[]>([]);
  const [selectedRepo, setSelectedRepo] = useState<string>('KamsaniTrails/AI_Codereview');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    loadRepos();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadRepos = async () => {
    try {
      const list = await api.getRepos();
      setRepos(list);
      const activeName = list[0]?.fullName || 'KamsaniTrails/AI_Codereview';
      setSelectedRepo(activeName);

      setMessages([
        {
          id: 'welcome',
          sender: 'assistant',
          text: `Connected to **${activeName}**.\n\nAsk questions about repository files, recent pull request diffs, potential security issues, or test coverage.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } catch {
      setMessages([
        {
          id: 'welcome',
          sender: 'assistant',
          text: `Ask questions about repository architecture, pull request diffs, security checks, or unit test coverage.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    }
  };

  const handleSend = async (customText?: string) => {
    const query = customText || input;
    if (!query.trim() || loading) return;

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text: query.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!customText) setInput('');
    setLoading(true);

    try {
      const res = await api.sendGlobalChat(userMsg.text, selectedRepo);
      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: 'assistant',
        text: res.response,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        latestReviewId: res.latestReviewId
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'assistant',
          text: `Error querying repository index: ${err.message}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const quickPrompts = [
    { label: 'Architecture overview', query: 'Explain the architecture and primary modules in this repository' },
    { label: 'Security audit', query: 'Are there any security vulnerabilities or leaked secrets in this repository?' },
    { label: 'Unit test gaps', query: 'Suggest unit test cases for the critical service paths' },
    { label: 'Latest PR summary', query: 'Explain the changes in the most recent pull request' }
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Repository Assistant
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Query indexed code symbols and pull request context.
          </p>
        </div>

        <div className="flex items-center space-x-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-md px-3 py-1.5">
          <Database className="w-3.5 h-3.5 text-zinc-500" />
          <span className="text-xs text-zinc-500">Repo:</span>
          <select
            value={selectedRepo}
            onChange={(e) => setSelectedRepo(e.target.value)}
            className="bg-transparent text-xs text-zinc-900 dark:text-zinc-100 font-medium focus:outline-none cursor-pointer"
          >
            {repos.length > 0 ? (
              repos.map((r) => (
                <option key={r.id} value={r.fullName} className="bg-white dark:bg-zinc-900">
                  {r.fullName}
                </option>
              ))
            ) : (
              <option value="KamsaniTrails/AI_Codereview" className="bg-white dark:bg-zinc-900">
                KamsaniTrails/AI_Codereview
              </option>
            )}
          </select>
        </div>
      </div>

      <div className="border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 rounded-lg overflow-hidden flex flex-col h-[560px]">
        <div className="px-4 py-2.5 bg-zinc-50 dark:bg-zinc-950/60 border-b border-zinc-200 dark:border-zinc-800 flex items-center space-x-2 overflow-x-auto">
          <span className="text-xs text-zinc-500 whitespace-nowrap">Prompts:</span>
          {quickPrompts.map((qp, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(qp.query)}
              disabled={loading}
              className="px-2.5 py-1 rounded-md text-xs font-medium bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 transition-colors whitespace-nowrap disabled:opacity-50"
            >
              {qp.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex items-start space-x-2.5 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {m.sender === 'assistant' && (
                <div className="w-7 h-7 rounded-md bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center flex-shrink-0 mt-0.5 text-zinc-600 dark:text-zinc-400">
                  <MessageSquare className="w-3.5 h-3.5" />
                </div>
              )}

              <div className="space-y-1.5 max-w-[80%]">
                <div
                  className={`rounded-lg px-4 py-2.5 text-xs sm:text-sm leading-relaxed ${
                    m.sender === 'user'
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                      : 'bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200'
                  }`}
                >
                  <div className="whitespace-pre-line">{m.text}</div>
                  <div
                    className={`text-[10px] mt-1.5 font-mono ${
                      m.sender === 'user' ? 'text-zinc-400 dark:text-zinc-500 text-right' : 'text-zinc-400'
                    }`}
                  >
                    {m.timestamp}
                  </div>
                </div>

                {m.latestReviewId && onSelectReview && (
                  <button
                    onClick={() => onSelectReview(m.latestReviewId!)}
                    className="inline-flex items-center space-x-1 text-xs text-blue-600 dark:text-blue-400 hover:underline font-medium pl-1"
                  >
                    <GitPullRequest className="w-3.5 h-3.5" />
                    <span>View pull request diff</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-center space-x-2.5 text-zinc-500 text-xs">
              <div className="w-7 h-7 rounded-md bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center">
                <MessageSquare className="w-3.5 h-3.5" />
              </div>
              <div className="bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 px-3 py-2 rounded-lg font-mono">
                Querying repository index...
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3 bg-zinc-50 dark:bg-zinc-950/60 border-t border-zinc-200 dark:border-zinc-800 flex items-center space-x-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question about this repository or pull request..."
            disabled={loading}
            className="flex-1 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-md px-3.5 py-2 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-zinc-200 disabled:opacity-40 text-white dark:text-zinc-900 rounded-md text-xs font-medium flex items-center space-x-1.5 transition-colors"
          >
            <span>Send</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
};
