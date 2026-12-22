import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { ZoyaOrb } from './ZoyaOrb';

interface AuthScreenProps {
  mode: 'login' | 'signup';
  error: string | null;
  onSwitchMode: (mode: 'login' | 'signup') => void;
  onGoogleAuth: () => Promise<void>;
  onBack: () => void;
}

export function AuthScreen({
  mode,
  error,
  onSwitchMode,
  onGoogleAuth,
  onBack,
}: AuthScreenProps) {
  const isSignup = mode === 'signup';

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center p-4 animate-zoya-fade">
      <div className="w-full max-w-md rounded-3xl bg-[#151027]/95 border border-white/[0.1] p-7 sm:p-9 space-y-6 zoya-surface-bg shadow-2xl shadow-[#6D28D9]/20">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs text-[#A49AB8] hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Piyu
        </button>

        <div className="flex flex-col items-center text-center space-y-3">
          <ZoyaOrb state="idle" size="sm" onClick={() => undefined} ariaLabel="Piyu AI" />
          <div>
            <h2 className="text-2xl font-bold text-white tracking-tight">
              {isSignup ? 'Create your account' : 'Welcome back 💜'}
            </h2>
            <p className="text-sm text-[#A49AB8] mt-1">
              {isSignup
                ? 'Start syncing your memories, notes, tasks, and reminders securely.'
                : 'Sign in to continue your private conversations with Piyu.'}
            </p>
          </div>
        </div>

        {/* Mode toggle */}
        <div className="grid grid-cols-2 p-1 rounded-xl bg-[#090714] border border-white/10">
          <button
            type="button"
            onClick={() => onSwitchMode('login')}
            className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
              !isSignup ? 'zoya-gradient text-white' : 'text-[#A49AB8] hover:text-white'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode('signup')}
            className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors ${
              isSignup ? 'zoya-gradient text-white' : 'text-[#A49AB8] hover:text-white'
            }`}
          >
            Create Account
          </button>
        </div>

        <div className="space-y-4">
          <button
            type="button"
            onClick={() => void onGoogleAuth()}
            className="w-full min-h-[52px] px-5 rounded-2xl zoya-glow-btn text-white text-sm font-semibold flex items-center justify-center gap-3 hover:brightness-110 active:scale-[0.98] transition-all"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1H12v2.9h5.35c-.23 1.5-1.73 4.4-5.35 4.4-3.22 0-5.85-2.66-5.85-5.95S8.78 6.5 12 6.5c1.83 0 3.06.78 3.76 1.45l2.56-2.47C16.68 3.96 14.55 3 12 3 7.03 3 3 7.03 3 12s4.03 9 9 9c5.19 0 8.63-3.65 8.63-8.79 0-.59-.06-1.04-.28-1.11Z"
              />
            </svg>
            {isSignup ? 'Sign up with Google' : 'Continue with Google'}
          </button>

          {error && (
            <p className="text-xs text-rose-300 text-center">{error}</p>
          )}

          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-[#1D1730]/80 border border-white/[0.07] text-xs text-[#A49AB8] leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#C084FC] shrink-0 mt-0.5" />
            <p>
              PIYU AI uses verified Google Sign-In powered by Firebase Authentication. No separate password is required or stored.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
