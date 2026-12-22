import { useMemo, useState } from 'react';
import { History, MessageSquare, Mic, Search, Trash2 } from 'lucide-react';
import type { SavedMessageRecord } from '../lib/zoyaStore';

interface HistoryViewProps {
  isSignedIn: boolean;
  onSignIn: () => void;
  records: SavedMessageRecord[];
  onClearHistory: () => Promise<void>;
  onOpenChat: () => void;
}

export function HistoryView({
  isSignedIn,
  onSignIn,
  records,
  onClearHistory,
  onOpenChat,
}: HistoryViewProps) {
  const [filterText, setFilterText] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'voice' | 'text'>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return records.filter((rec) => {
      if (sourceFilter !== 'all' && rec.source !== sourceFilter) return false;
      if (q && !rec.text.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [records, filterText, sourceFilter]);

  function formatTimestamp(ts: unknown): string {
    if (ts && typeof ts === 'object' && 'toDate' in ts && typeof (ts as any).toDate === 'function') {
      return (ts as any).toDate().toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    return 'Just saved';
  }

  return (
    <div className="space-y-6 animate-zoya-fade">
      <div className="rounded-3xl bg-[#151027]/90 border border-white/[0.08] p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-white">Conversation History</h2>
            <p className="text-sm text-[#A49AB8] mt-1">
              Real saved voice and text messages synced securely when memory is enabled.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenChat}
              className="min-h-[42px] px-4 rounded-xl zoya-glow-btn text-white text-xs font-semibold whitespace-nowrap"
            >
              Open Chat
            </button>
            {isSignedIn && records.length > 0 && !confirmClear && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="min-h-[42px] px-3.5 rounded-xl bg-white/[0.06] border border-white/10 text-xs text-rose-300 hover:bg-rose-500/15 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            )}
            {confirmClear && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await onClearHistory();
                    setConfirmClear(false);
                  }}
                  className="min-h-[42px] px-3.5 rounded-xl bg-rose-600 text-white text-xs font-semibold whitespace-nowrap"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[42px] px-3 rounded-xl border border-white/15 text-xs text-white"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {isSignedIn && (
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#A49AB8] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Search past conversations…"
                className="w-full min-h-[46px] pl-11 pr-4 rounded-xl text-sm bg-[#090714] border border-white/10 text-white placeholder:text-[#A49AB8]/70 focus:outline-none focus:border-[#A855F7]/60"
              />
            </div>
            <div className="inline-flex p-1 rounded-xl bg-[#090714] border border-white/10 self-start">
              {(['all', 'voice', 'text'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSourceFilter(mode)}
                  className={`min-h-[38px] px-4 rounded-lg text-xs font-medium capitalize transition-colors ${
                    sourceFilter === mode
                      ? 'zoya-gradient text-white'
                      : 'text-[#A49AB8] hover:text-white'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {!isSignedIn ? (
        <div className="rounded-3xl bg-[#1D1730]/85 border border-white/[0.08] p-10 text-center space-y-4">
          <History className="w-7 h-7 mx-auto text-[#C084FC]" />
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-white">Sign in to view history</h3>
            <p className="text-sm text-[#A49AB8] max-w-sm mx-auto">
              Your conversation history is kept private inside your Google account.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="min-h-[46px] px-6 rounded-xl zoya-glow-btn text-white text-sm font-semibold"
          >
            Sign in with Google
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl bg-[#1D1730]/85 border border-white/[0.08] p-10 text-center space-y-2">
          <MessageSquare className="w-6 h-6 mx-auto text-[#A49AB8]" />
          <p className="text-sm font-medium text-white">No saved messages found</p>
          <p className="text-xs text-[#A49AB8]">
            Start a chat or voice conversation with Memory enabled and it will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((rec) => (
            <article
              key={rec.id}
              className="rounded-2xl bg-[#1D1730]/85 border border-white/[0.08] p-5 space-y-2"
            >
              <div className="flex items-center justify-between gap-3 text-xs text-[#A49AB8]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#C084FC]">
                  {rec.source === 'voice' ? <Mic className="w-3.5 h-3.5" /> : <MessageSquare className="w-3.5 h-3.5" />}
                  {rec.role === 'user' ? 'You' : 'Piyu'} · {rec.source}
                </span>
                <span className="tabular-nums">{formatTimestamp(rec.createdAt)}</span>
              </div>
              <p className="text-sm text-white/95 whitespace-pre-wrap leading-relaxed">
                {rec.text}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
