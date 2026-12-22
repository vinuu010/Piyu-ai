import { useState } from 'react';
import {
  Bell,
  CheckSquare,
  History,
  LogOut,
  NotebookPen,
  Settings,
  Shield,
  User as UserIcon,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppScreen, UserProfile } from '../types';

interface ProfileViewProps {
  user: User | null;
  profile: UserProfile | null;
  counts: {
    memories: number;
    notes: number;
    tasks: number;
    reminders: number;
    history: number;
  };
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onUpdateName: (name: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onNavigate: (screen: AppScreen) => void;
}

export function ProfileView({
  user,
  profile,
  counts,
  onOpenAuth,
  onUpdateName,
  onSignOut,
  onNavigate,
}: ProfileViewProps) {
  const [nameDraft, setNameDraft] = useState(profile?.displayName || user?.displayName || '');
  const [savedNotice, setSavedNotice] = useState(false);

  if (!user) {
    return (
      <div className="rounded-3xl bg-[#151027]/90 border border-white/[0.08] p-10 text-center space-y-4 animate-zoya-fade">
        <div className="w-16 h-16 mx-auto rounded-full bg-[#A855F7]/15 border border-[#A855F7]/30 flex items-center justify-center text-[#C084FC]">
          <UserIcon className="w-7 h-7" />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-white">Your Profile</h2>
          <p className="text-sm text-[#A49AB8] max-w-sm mx-auto">
            Sign in or create an account to personalize how Piyu addresses you and sync your data.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="min-h-[46px] px-6 rounded-xl zoya-glow-btn text-white text-sm font-semibold"
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth('signup')}
            className="min-h-[46px] px-6 rounded-xl bg-[#1D1730] border border-white/15 text-white text-sm font-semibold"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-zoya-fade">
      <div className="rounded-3xl bg-[#151027]/90 border border-white/[0.08] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={profile?.displayName || 'Profile'}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-full object-cover border-2 border-[#A855F7]/50 shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-full zoya-gradient flex items-center justify-center text-white text-xl font-bold shrink-0">
              {(profile?.displayName || user.displayName || 'Z').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h2 className="text-xl font-semibold text-white truncate">
              {profile?.displayName || user.displayName || 'PIYU User'}
            </h2>
            <p className="text-sm text-[#A49AB8] truncate">{user.email}</p>
            <p className="text-xs text-[#C084FC] mt-1">
              Voice: {profile?.voiceName || 'Zephyr'} · Memory {profile?.memoryEnabled ? 'Active' : 'Paused'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void onSignOut()}
          className="min-h-[44px] px-5 rounded-xl bg-white/[0.06] border border-white/12 text-xs font-semibold text-white hover:bg-white/10 inline-flex items-center gap-2 self-start sm:self-auto"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>

      {/* Real stored data summary */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Memories', value: counts.memories, icon: Shield, target: 'settings' as AppScreen },
          { label: 'Notes', value: counts.notes, icon: NotebookPen, target: 'notes' as AppScreen },
          { label: 'Tasks', value: counts.tasks, icon: CheckSquare, target: 'tasks' as AppScreen },
          { label: 'Reminders', value: counts.reminders, icon: Bell, target: 'reminders' as AppScreen },
          { label: 'Messages', value: counts.history, icon: History, target: 'history' as AppScreen },
        ].map(({ label, value, icon: Icon, target }) => (
          <button
            key={label}
            type="button"
            onClick={() => onNavigate(target)}
            className="p-4 rounded-2xl bg-[#1D1730]/85 border border-white/[0.08] hover:border-[#A855F7]/45 transition-colors text-left space-y-2"
          >
            <Icon className="w-4 h-4 text-[#C084FC]" />
            <p className="text-2xl font-bold text-white tabular-nums">{value}</p>
            <p className="text-xs text-[#A49AB8]">{label}</p>
          </button>
        ))}
      </div>

      {/* Preferred name editor */}
      <div className="rounded-3xl bg-[#1D1730]/85 border border-white/[0.08] p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-base font-semibold text-white">Personal Greeting</h3>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="text-xs text-[#C084FC] inline-flex items-center gap-1 hover:underline"
          >
            <Settings className="w-3.5 h-3.5" />
            All Settings
          </button>
        </div>
        <form
          className="flex flex-col sm:flex-row gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!nameDraft.trim()) return;
            await onUpdateName(nameDraft.trim());
            setSavedNotice(true);
            setTimeout(() => setSavedNotice(false), 2500);
          }}
        >
          <input
            type="text"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            placeholder="Name Piyu should call you"
            className="flex-1 min-h-[46px] px-4 rounded-xl text-sm bg-[#090714] border border-white/10 text-white focus:outline-none focus:border-[#A855F7]/60"
          />
          <button
            type="submit"
            className="min-h-[46px] px-6 rounded-xl zoya-glow-btn text-white text-sm font-semibold whitespace-nowrap"
          >
            Save Name
          </button>
        </form>
        {savedNotice && <p className="text-xs text-emerald-400">Saved! Piyu will greet you by this name.</p>}
      </div>
    </div>
  );
}
