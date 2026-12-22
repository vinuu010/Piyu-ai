import { ArrowUpRight, Phone, X } from 'lucide-react';
import type { DeviceActionResult } from '../types';

interface ActionCardProps {
  action: DeviceActionResult;
  onDismiss: () => void;
}

export function ActionCard({ action, onDismiss }: ActionCardProps) {
  return (
    <div className="p-4 rounded-2xl bg-[#151027]/95 border border-[#A855F7]/30 text-white space-y-3 animate-zoya-fade shadow-lg shadow-[#6D28D9]/15">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] font-medium text-[#C084FC] tracking-wide">
            {action.action} · {action.platform === 'android_native' ? 'Android Native' : 'Web Browser'} · {action.status.replace('_', ' ')}
          </p>
          <p className="text-sm text-white/90 leading-relaxed">{action.message}</p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss action card"
          className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#A49AB8] hover:text-white hover:bg-white/10 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {action.url && (
        <div className="flex flex-wrap gap-2">
          {action.action === 'makeCall' ? (
            <a
              href={action.url}
              className="min-h-[42px] px-4 py-2 rounded-xl zoya-glow-btn text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Phone className="w-3.5 h-3.5" />
              Open Dialer ({action.phoneNumber})
            </a>
          ) : (
            <a
              href={action.url}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-4 py-2 rounded-xl zoya-glow-btn text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              Open {action.appName || 'Link'}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      )}

      {action.matches && action.matches.length > 0 && (
        <div className="flex flex-col gap-1.5 pt-1">
          {action.matches.map((match, idx) => (
            <a
              key={`${match.phoneNumber}-${idx}`}
              href={`tel:${match.phoneNumber.replace(/[\s\-()]/g, '')}`}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1D1730] border border-white/10 flex items-center justify-between text-xs hover:border-[#A855F7]/50 transition-colors"
            >
              <span className="font-medium text-white">{match.name}</span>
              <span className="font-mono tabular-nums text-[#A49AB8]">
                {match.phoneNumber}
              </span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
