import { useState } from 'react';
import { ArrowUpRight, Globe, Link2, Search } from 'lucide-react';
import type { CitationSource } from '../types';

interface ResearchHistoryItem {
  id: string;
  query: string;
  url?: string;
  answer: string;
  sources: CitationSource[];
  timestamp: string;
}

export function ResearchView() {
  const [mode, setMode] = useState<'search' | 'url'>('search');
  const [query, setQuery] = useState('');
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<ResearchHistoryItem[]>([]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    const cleanQuery = query.trim();
    const cleanUrl = url.trim();
    if (mode === 'search' && !cleanQuery) return;
    if (mode === 'url' && !cleanUrl) return;

    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: cleanQuery,
          url: mode === 'url' ? cleanUrl : '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Research request failed.');
      setResults((prev) => [
        {
          id: `${Date.now()}`,
          query: cleanQuery || cleanUrl,
          url: mode === 'url' ? cleanUrl : undefined,
          answer: data.answer || '',
          sources: Array.isArray(data.sources) ? data.sources : [],
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
        ...prev,
      ]);
      if (mode === 'search') setQuery('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete search.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6 animate-zoya-fade">
      <div className="rounded-3xl bg-[#151027]/90 border border-white/[0.08] p-6 sm:p-8 space-y-5 zoya-surface-bg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-white">Internet Search & Research</h2>
            <p className="text-sm text-[#A49AB8] mt-1">
              Live Google Search grounding and webpage summarization with verified source links.
            </p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-[#090714] border border-white/10 self-start">
            <button
              type="button"
              onClick={() => setMode('search')}
              className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'search' ? 'zoya-gradient text-white' : 'text-[#A49AB8] hover:text-white'
              }`}
            >
              Web Search
            </button>
            <button
              type="button"
              onClick={() => setMode('url')}
              className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'url' ? 'zoya-gradient text-white' : 'text-[#A49AB8] hover:text-white'
              }`}
            >
              Summarize URL
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'url' && (
            <div className="relative">
              <Link2 className="w-4 h-4 text-[#A49AB8] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/article"
                required
                className="w-full min-h-[48px] pl-11 pr-4 rounded-xl text-sm bg-[#090714] border border-white/10 text-white placeholder:text-[#A49AB8]/70 focus:outline-none focus:border-[#A855F7]/60"
              />
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#A49AB8] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  mode === 'search'
                    ? 'Ask about latest news, compare phones, research any topic…'
                    : 'Optional focus question for this webpage…'
                }
                required={mode === 'search'}
                className="w-full min-h-[48px] pl-11 pr-4 rounded-xl text-sm bg-[#090714] border border-white/10 text-white placeholder:text-[#A49AB8]/70 focus:outline-none focus:border-[#A855F7]/60"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="min-h-[48px] px-6 rounded-xl zoya-glow-btn text-white text-sm font-semibold whitespace-nowrap disabled:opacity-50"
            >
              {loading ? 'Researching…' : mode === 'search' ? 'Search Live' : 'Summarize'}
            </button>
          </div>
        </form>

        {error && <p className="text-sm text-rose-300">{error}</p>}

        <div className="flex flex-wrap gap-2">
          {[
            'Latest AI news today',
            'Best budget smartphones in India under 20000',
            'Explain quantum computing simply in Hinglish',
          ].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setMode('search');
                setQuery(preset);
              }}
              className="min-h-[38px] px-3.5 rounded-xl text-xs text-[#E9D5FF] bg-[#1D1730] border border-white/10 hover:border-[#A855F7]/50 transition-colors"
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {results.length === 0 ? (
        <div className="rounded-3xl bg-[#1D1730]/85 border border-white/[0.08] p-10 text-center space-y-2">
          <Globe className="w-6 h-6 mx-auto text-[#C084FC]" />
          <p className="text-sm font-medium text-white">No searches yet</p>
          <p className="text-xs text-[#A49AB8]">
            Run a live query or paste a public URL to get grounded answers with source links.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {results.map((item) => (
            <article
              key={item.id}
              className="rounded-3xl bg-[#1D1730]/85 border border-white/[0.08] p-6 sm:p-8 space-y-5"
            >
              <div className="border-b border-white/[0.08] pb-4">
                <h3 className="text-base font-semibold text-white">{item.query}</h3>
                <p className="text-xs text-[#A49AB8] mt-1 tabular-nums">
                  {item.url ? 'URL summary' : 'Web search'} · {item.timestamp} · {item.sources.length} source{item.sources.length === 1 ? '' : 's'}
                </p>
              </div>
              <div className="text-sm text-white/90 leading-relaxed whitespace-pre-wrap max-w-[72ch]">
                {item.answer}
              </div>
              {item.sources.length > 0 && (
                <div className="pt-4 border-t border-white/[0.08] space-y-2">
                  <p className="text-xs font-medium text-[#C084FC]">Verified Sources</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {item.sources.map((src, idx) => (
                      <a
                        key={`${src.url}-${idx}`}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#090714] border border-white/10 flex items-center justify-between gap-2 text-xs text-white/90 hover:border-[#A855F7]/50 transition-colors"
                      >
                        <span className="truncate">{src.title}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 shrink-0 text-[#C084FC]" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
