import { useEffect, useState } from 'react';
import { Bell, CalendarPlus, Check, Edit3, Plus, Trash2 } from 'lucide-react';
import type { NoteItem, ReminderItem, TaskItem } from '../types';
import { downloadReminderIcs } from '../lib/deviceBridge';

interface DailyViewProps {
  initialSection?: 'reminders' | 'tasks' | 'notes' | 'helper';
  initialHelperMode?: 'summary' | 'email' | 'translate' | 'math' | 'study' | 'schedule' | 'business';
  isSignedIn: boolean;
  onSignIn: () => void;
  notes: NoteItem[];
  tasks: TaskItem[];
  reminders: ReminderItem[];
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestNotificationPermission: () => Promise<void>;
  onAddNote: (title: string, body: string) => Promise<void>;
  onUpdateNote: (id: string, title: string, body: string) => Promise<void>;
  onDeleteNote: (id: string) => Promise<void>;
  onAddTask: (title: string, priority: 'low' | 'medium' | 'high', dueDate: string) => Promise<void>;
  onToggleTask: (id: string, completed: boolean) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onAddReminder: (title: string, scheduledAt: string, notes: string) => Promise<void>;
  onCompleteReminder: (id: string) => Promise<void>;
  onDeleteReminder: (id: string) => Promise<void>;
}

const HELPER_MODES = [
  { key: 'summary', label: 'Daily Summary' },
  { key: 'email', label: 'Writing / Email' },
  { key: 'translate', label: 'Translation' },
  { key: 'study', label: 'Study Assistant' },
  { key: 'math', label: 'Math Solver' },
  { key: 'schedule', label: 'Schedule' },
  { key: 'business', label: 'Business Ideas' },
] as const;

export function DailyView({
  initialSection = 'reminders',
  initialHelperMode = 'summary',
  isSignedIn,
  onSignIn,
  notes,
  tasks,
  reminders,
  notificationPermission,
  onRequestNotificationPermission,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onAddReminder,
  onCompleteReminder,
  onDeleteReminder,
}: DailyViewProps) {
  const [section, setSection] = useState<'reminders' | 'tasks' | 'notes' | 'helper'>(initialSection);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [taskDue, setTaskDue] = useState('');
  const [remTitle, setRemTitle] = useState('');
  const [remTime, setRemTime] = useState(() => {
    const d = new Date(Date.now() + 30 * 60 * 1000);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  });
  const [remNotes, setRemNotes] = useState('');
  const [helperMode, setHelperMode] = useState<string>(initialHelperMode);
  const [helperPrompt, setHelperPrompt] = useState('');
  const [helperLoading, setHelperLoading] = useState(false);
  const [helperOutput, setHelperOutput] = useState('');
  const [helperError, setHelperError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    setHelperMode(initialHelperMode);
  }, [initialHelperMode]);

  async function runHelper(e: React.FormEvent) {
    e.preventDefault();
    if (helperLoading) return;
    setHelperLoading(true);
    setHelperError(null);
    try {
      const context =
        helperMode === 'summary'
          ? `Open tasks (${tasks.filter((t) => !t.completed).length}): ${tasks
              .filter((t) => !t.completed)
              .map((t) => `${t.title} [${t.priority}]`)
              .join('; ') || 'None'}\nScheduled reminders (${reminders.filter((r) => r.status === 'scheduled').length}): ${reminders
              .filter((r) => r.status === 'scheduled')
              .map((r) => `${r.title} at ${r.scheduledAt}`)
              .join('; ') || 'None'}\nRecent notes: ${notes
              .slice(0, 5)
              .map((n) => n.title)
              .join('; ') || 'None'}`
          : '';
      const res = await fetch('/api/daily', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: helperMode, prompt: helperPrompt.trim(), context }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate response.');
      setHelperOutput(data.result || '');
    } catch (err) {
      setHelperError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setHelperLoading(false);
    }
  }

  return (
    <div className="space-y-6 animate-zoya-fade">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white">
            {section === 'reminders'
              ? 'Reminder Manager'
              : section === 'tasks'
                ? 'Task Manager'
                : section === 'notes'
                  ? 'Notes Manager'
                  : 'Study, Translate & Writing'}
          </h2>
          <p className="text-sm text-[#A49AB8] mt-0.5 tabular-nums">
            {reminders.filter((r) => r.status === 'scheduled').length} scheduled · {tasks.filter((t) => !t.completed).length} open tasks · {notes.length} notes
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#151027] border border-white/10 overflow-x-auto max-w-full">
          {(
            [
              ['reminders', 'Reminders'],
              ['tasks', 'Tasks'],
              ['notes', 'Notes'],
              ['helper', 'AI Tools'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                section === key ? 'zoya-gradient text-white' : 'text-[#A49AB8] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {!isSignedIn && section !== 'helper' && (
        <div className="rounded-3xl bg-[#1D1730]/85 border border-white/[0.08] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-white">
              Sign in to save your reminders, tasks, and notes
            </h3>
            <p className="text-sm text-[#A49AB8]">
              Everything stays private under your Google account.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="min-h-[44px] px-5 rounded-xl zoya-glow-btn text-white text-sm font-semibold whitespace-nowrap shrink-0"
          >
            Sign in
          </button>
        </div>
      )}

      {feedback && <p className="text-xs text-emerald-400">{feedback}</p>}

      {section === 'reminders' && isSignedIn && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-3xl bg-[#151027]/90 border border-white/[0.08] p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-white">Schedule Reminder</h3>
                <p className="text-xs text-[#A49AB8] mt-1">
                  Alerts: {notificationPermission === 'granted' ? 'Enabled' : notificationPermission === 'denied' ? 'Blocked' : notificationPermission === 'unsupported' ? 'Unavailable here' : 'Not enabled'}
                </p>
              </div>
              {notificationPermission === 'default' && (
                <button
                  type="button"
                  onClick={() => void onRequestNotificationPermission()}
                  className="min-h-[38px] px-3 rounded-xl text-xs font-medium bg-[#1D1730] border border-[#A855F7]/35 text-[#E9D5FF] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5" />
                  Enable
                </button>
              )}
            </div>

            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!remTitle.trim() || !remTime) return;
                await onAddReminder(remTitle.trim(), new Date(remTime).toISOString(), remNotes.trim());
                setRemTitle('');
                setRemNotes('');
                setFeedback('Reminder saved! Export .ics for an alarm when this tab is closed.');
                setTimeout(() => setFeedback(null), 4000);
              }}
            >
              <input
                type="text"
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                required
                placeholder="Reminder title, e.g. Drink water"
                className="w-full min-h-[46px] px-4 rounded-xl text-sm bg-[#090714] border border-white/10 text-white focus:outline-none focus:border-[#A855F7]/60"
              />
              <input
                type="datetime-local"
                value={remTime}
                onChange={(e) => setRemTime(e.target.value)}
                required
                className="w-full min-h-[46px] px-4 rounded-xl text-sm font-mono tabular-nums bg-[#090714] border border-white/10 text-white focus:outline-none"
              />
              <textarea
                value={remNotes}
                onChange={(e) => setRemNotes(e.target.value)}
                placeholder="Optional note"
                rows={2}
                className="w-full p-3.5 rounded-xl text-sm bg-[#090714] border border-white/10 text-white focus:outline-none resize-none"
              />
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl zoya-glow-btn text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                Save Reminder
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 rounded-3xl bg-[#1D1730]/85 border border-white/[0.08] p-6">
            <h3 className="text-base font-semibold text-white mb-4">Your Reminders</h3>
            {reminders.length === 0 ? (
              <p className="text-sm text-[#A49AB8] py-8 text-center">No reminders scheduled yet.</p>
            ) : (
              <ul className="divide-y divide-white/[0.06]">
                {reminders.map((rem) => {
                  const d = new Date(rem.scheduledAt);
                  const readable = Number.isNaN(d.getTime())
                    ? rem.scheduledAt
                    : d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
                  return (
                    <li key={rem.id} className="py-4 flex items-start justify-between gap-4">
                      <div className="min-w-0 space-y-1">
                        <p className={`text-sm font-medium ${rem.status === 'completed' ? 'line-through opacity-50' : 'text-white'}`}>
                          {rem.title}
                        </p>
                        <p className="text-xs text-[#A49AB8] tabular-nums">
                          {readable} · {rem.status}
                        </p>
                        {rem.notes && <p className="text-xs text-[#C4BAD6]">{rem.notes}</p>}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => downloadReminderIcs(rem)}
                          title="Export to Calendar (.ics)"
                          aria-label="Export reminder to calendar"
                          className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[#C084FC] hover:bg-white/10"
                        >
                          <CalendarPlus className="w-4 h-4" />
                        </button>
                        {rem.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => void onCompleteReminder(rem.id)}
                            aria-label="Complete reminder"
                            className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-emerald-400 hover:bg-white/10"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void onDeleteReminder(rem.id)}
                          aria-label="Delete reminder"
                          className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[#A49AB8] hover:text-rose-300 hover:bg-white/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {section === 'tasks' && isSignedIn && (
        <div className="rounded-3xl bg-[#1D1730]/85 border border-white/[0.08] p-6 space-y-6">
          <form
            className="grid grid-cols-1 md:grid-cols-12 gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!taskTitle.trim()) return;
              await onAddTask(taskTitle.trim(), taskPriority, taskDue);
              setTaskTitle('');
              setTaskDue('');
            }}
          >
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              required
              placeholder="Add a task for today…"
              className="md:col-span-6 min-h-[46px] px-4 rounded-xl text-sm bg-[#090714] border border-white/10 text-white focus:outline-none focus:border-[#A855F7]/60"
            />
            <select
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as 'low' | 'medium' | 'high')}
              aria-label="Task priority"
              className="md:col-span-2 min-h-[46px] px-3 rounded-xl text-sm bg-[#090714] border border-white/10 text-white"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
            <input
              type="date"
              value={taskDue}
              onChange={(e) => setTaskDue(e.target.value)}
              className="md:col-span-2 min-h-[46px] px-3 rounded-xl text-sm font-mono bg-[#090714] border border-white/10 text-white"
            />
            <button type="submit" className="md:col-span-2 min-h-[46px] rounded-xl zoya-glow-btn text-white text-sm font-semibold">
              Add Task
            </button>
          </form>

          {tasks.length === 0 ? (
            <p className="text-sm text-[#A49AB8] py-8 text-center">No tasks yet.</p>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {tasks.map((task) => (
                <li key={task.id} className="py-3.5 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => void onToggleTask(task.id, !task.completed)}
                    className="flex items-center gap-3 text-left flex-1 min-w-0 min-h-[40px]"
                  >
                    <span
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        task.completed ? 'zoya-gradient border-transparent text-white' : 'border-white/30'
                      }`}
                    >
                      {task.completed && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <div className="min-w-0">
                      <p className={`text-sm truncate ${task.completed ? 'line-through opacity-50' : 'text-white'}`}>
                        {task.title}
                      </p>
                      <p className="text-xs text-[#A49AB8] tabular-nums">
                        {task.priority} priority{task.dueDate ? ` · due ${task.dueDate}` : ''}
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDeleteTask(task.id)}
                    aria-label="Delete task"
                    className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-[#A49AB8] hover:text-rose-300 hover:bg-white/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {section === 'notes' && isSignedIn && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-3xl bg-[#151027]/90 border border-white/[0.08] p-6 space-y-4">
            <h3 className="text-base font-semibold text-white">
              {editingNoteId ? 'Edit Note' : 'New Note'}
            </h3>
            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!noteTitle.trim()) return;
                if (editingNoteId) {
                  await onUpdateNote(editingNoteId, noteTitle.trim(), noteBody.trim());
                  setEditingNoteId(null);
                } else {
                  await onAddNote(noteTitle.trim(), noteBody.trim());
                }
                setNoteTitle('');
                setNoteBody('');
              }}
            >
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                required
                placeholder="Note title"
                className="w-full min-h-[46px] px-4 rounded-xl text-sm bg-[#090714] border border-white/10 text-white focus:outline-none focus:border-[#A855F7]/60"
              />
              <textarea
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                rows={6}
                placeholder="Write your ideas or notes…"
                className="w-full p-4 rounded-xl text-sm bg-[#090714] border border-white/10 text-white focus:outline-none resize-none"
              />
              <div className="flex gap-2">
                <button type="submit" className="flex-1 min-h-[46px] rounded-xl zoya-glow-btn text-white text-sm font-semibold">
                  {editingNoteId ? 'Save Changes' : 'Save Note'}
                </button>
                {editingNoteId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingNoteId(null);
                      setNoteTitle('');
                      setNoteBody('');
                    }}
                    className="min-h-[46px] px-4 rounded-xl border border-white/15 text-sm text-white"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 content-start">
            {notes.length === 0 ? (
              <div className="sm:col-span-2 rounded-3xl bg-[#1D1730]/85 border border-white/[0.08] p-10 text-center text-sm text-[#A49AB8]">
                No notes saved yet.
              </div>
            ) : (
              notes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-2xl bg-[#1D1730]/85 border border-white/[0.08] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold text-white">{note.title}</h4>
                    <p className="text-xs text-[#A49AB8] whitespace-pre-wrap line-clamp-6 leading-relaxed">
                      {note.body}
                    </p>
                  </div>
                  <div className="flex justify-end gap-1 pt-2 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNoteId(note.id);
                        setNoteTitle(note.title);
                        setNoteBody(note.body);
                      }}
                      aria-label="Edit note"
                      className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#A49AB8] hover:text-white hover:bg-white/10"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteNote(note.id)}
                      aria-label="Delete note"
                      className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#A49AB8] hover:text-rose-300 hover:bg-white/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {section === 'helper' && (
        <div className="rounded-3xl bg-[#151027]/90 border border-white/[0.08] p-6 sm:p-8 space-y-5 zoya-surface-bg">
          <div className="flex flex-wrap gap-2">
            {HELPER_MODES.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setHelperMode(m.key)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                  helperMode === m.key
                    ? 'zoya-gradient text-white'
                    : 'bg-[#1D1730] border border-white/10 text-[#A49AB8] hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <form onSubmit={runHelper} className="space-y-3">
            <textarea
              value={helperPrompt}
              onChange={(e) => setHelperPrompt(e.target.value)}
              rows={3}
              required={helperMode !== 'summary'}
              placeholder={
                helperMode === 'summary'
                  ? 'Optional focus (Piyu reads your real saved tasks, reminders & notes)…'
                  : 'Ask Piyu in English, Hindi, Hinglish, or Marathi…'
              }
              className="w-full p-4 rounded-xl text-sm bg-[#090714] border border-white/10 text-white placeholder:text-[#A49AB8]/70 focus:outline-none focus:border-[#A855F7]/60 resize-none"
            />
            <button
              type="submit"
              disabled={helperLoading}
              className="min-h-[46px] px-6 rounded-xl zoya-glow-btn text-white text-sm font-semibold disabled:opacity-50"
            >
              {helperLoading ? 'Preparing…' : 'Ask Piyu'}
            </button>
          </form>

          {helperError && <p className="text-sm text-rose-300">{helperError}</p>}

          {helperOutput && (
            <div className="pt-5 border-t border-white/[0.08] text-sm text-white/95 whitespace-pre-wrap leading-relaxed max-w-[75ch]">
              {helperOutput}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
