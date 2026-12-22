import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  Mic,
  Paperclip,
  Plus,
  RotateCcw,
  Send,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type {
  ChatMessage,
  DeviceActionResult,
  ImageAttachment,
  LiveSessionState,
} from '../types';
import { ActionCard } from './ActionCard';

interface ChatViewProps {
  messages: ChatMessage[];
  liveState: LiveSessionState;
  liveUserDraft: string;
  liveZoyaDraft: string;
  sendingText: boolean;
  userName?: string;
  latestAction: DeviceActionResult | null;
  onDismissAction: () => void;
  onSendMessage: (text: string, attachment?: ImageAttachment | null) => Promise<void>;
  onRegenerate: (assistantMessageIndex: number) => Promise<void>;
  onNewChat: () => void;
  onClearChat: () => void;
  onOpenVoice: () => void;
}

const STARTER_PROMPTS = [
  'Hello Piyu',
  'Hindi mein baat karo',
  'Hinglish mein baat karo',
  'WhatsApp kholo',
  'Search latest news',
  'Call 9876543210',
];

export function ChatView({
  messages,
  liveState,
  liveUserDraft,
  liveZoyaDraft,
  sendingText,
  userName,
  latestAction,
  onDismissAction,
  onSendMessage,
  onRegenerate,
  onNewChat,
  onClearChat,
  onOpenVoice,
}: ChatViewProps) {
  const [inputText, setInputText] = useState('');
  const [attachment, setAttachment] = useState<ImageAttachment | null>(null);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, liveUserDraft, liveZoyaDraft, sendingText]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachError(null);
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      setAttachError('Only PNG, JPEG, WebP, or GIF images are supported.');
      return;
    }
    if (file.size > 3.2 * 1024 * 1024) {
      setAttachError('Please pick an image smaller than 3 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setAttachment({
        name: file.name,
        mimeType: file.type,
        data: base64,
        previewUrl: result,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function copyMessage(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard blocked
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if ((!inputText.trim() && !attachment) || sendingText) return;
    const text = inputText.trim();
    const att = attachment;
    setInputText('');
    setAttachment(null);
    await onSendMessage(text, att);
  }

  return (
    <div className="flex flex-col h-[calc(100vh-9.5rem)] lg:h-[calc(100vh-7.5rem)] rounded-3xl bg-[#151027]/90 border border-white/[0.08] overflow-hidden animate-zoya-fade">
      {/* Chat Header */}
      <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3 bg-[#151027]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-full overflow-hidden border border-[#A855F7]/40 shrink-0 bg-[#090714]">
            <img
              src="/assets/aistudio/IMG_20261222_220243_a8178dd4.jpg"
              alt="Piyu avatar"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-[50%_35%]"
            />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-white truncate">Piyu</h2>
            <p className="text-[11px] text-[#A49AB8] flex items-center gap-1.5 truncate">
              {liveState === 'speaking' ? (
                <>
                  <Volume2 className="w-3 h-3 text-[#C084FC]" />
                  <span className="text-[#C084FC]">Speaking live audio…</span>
                </>
              ) : (
                <span>Hindi · English · Hinglish · Multimodal</span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onNewChat}
            className="min-h-[38px] px-3 rounded-xl bg-white/[0.06] border border-white/10 text-xs font-medium text-white hover:bg-white/10 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New Chat</span>
          </button>
          <button
            type="button"
            onClick={onClearChat}
            aria-label="Clear chat"
            title="Clear chat"
            className="min-w-[38px] min-h-[38px] rounded-xl text-[#A49AB8] hover:text-rose-300 hover:bg-white/5 flex items-center justify-center"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Latest Device Action */}
      {latestAction && (
        <div className="px-4 pt-3">
          <ActionCard action={latestAction} onDismiss={onDismissAction} />
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4">
        {messages.length === 0 && !liveUserDraft && !liveZoyaDraft ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-5 py-8">
            <div className="space-y-2">
              <h3 className="text-xl font-semibold text-white">
                Hi{userName ? `, ${userName}` : ''}! Ready to chat? 💜
              </h3>
              <p className="text-sm text-[#A49AB8]">
                Ask me anything, attach an image, switch languages naturally, or trigger safe device actions.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {STARTER_PROMPTS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => void onSendMessage(sample)}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#1D1730] border border-white/10 text-xs text-white/90 hover:border-[#A855F7]/50 transition-colors whitespace-nowrap"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg, idx) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[86%] sm:max-w-[74%] rounded-2xl px-4 py-3 text-sm leading-relaxed space-y-2 ${
                    msg.role === 'user'
                      ? 'zoya-gradient text-white rounded-br-md shadow-md shadow-[#6D28D9]/25'
                      : 'bg-[#1D1730] border border-white/[0.08] text-white/95 rounded-bl-md'
                  }`}
                >
                  {msg.attachmentPreviewUrl && (
                    <img
                      src={msg.attachmentPreviewUrl}
                      alt={msg.attachmentName || 'Attached image'}
                      className="max-h-56 rounded-xl object-cover border border-white/10"
                    />
                  )}
                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>

                  {msg.sources && msg.sources.length > 0 && (
                    <div className="pt-2 border-t border-white/10 space-y-1">
                      {msg.sources.map((src, i) => (
                        <a
                          key={`${src.url}-${i}`}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1.5 text-xs text-[#C084FC] underline underline-offset-2 break-all"
                        >
                          <Globe className="w-3 h-3 shrink-0" />
                          <span>{src.title}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                {/* Message meta & actions */}
                <div className="mt-1 px-1 flex items-center gap-2 text-[11px] text-[#A49AB8] tabular-nums">
                  <span>
                    {msg.source === 'voice' ? 'Voice' : 'Text'} · {msg.timestamp}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyMessage(msg.id, msg.text)}
                    className="inline-flex items-center gap-1 hover:text-white transition-colors"
                    aria-label="Copy message"
                  >
                    {copiedId === msg.id ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                  </button>
                  {msg.role === 'assistant' && idx > 0 && (
                    <button
                      type="button"
                      disabled={sendingText}
                      onClick={() => void onRegenerate(idx)}
                      className="inline-flex items-center gap-1 hover:text-white transition-colors disabled:opacity-40"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Regenerate</span>
                    </button>
                  )}
                </div>
              </div>
            ))}

            {liveUserDraft && (
              <div className="flex justify-end">
                <div className="max-w-[80%] rounded-2xl rounded-br-md px-4 py-3 text-sm zoya-gradient text-white opacity-90">
                  {liveUserDraft}
                </div>
              </div>
            )}

            {liveZoyaDraft && (
              <div className="flex justify-start">
                <div className="max-w-[80%] rounded-2xl rounded-bl-md px-4 py-3 text-sm bg-[#1D1730] border border-[#A855F7]/30 text-white">
                  {liveZoyaDraft}
                </div>
              </div>
            )}

            {sendingText && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-md px-4 py-3.5 bg-[#1D1730] border border-white/[0.08] flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#A855F7] zoya-dot" />
                  <span className="w-2 h-2 rounded-full bg-[#A855F7] zoya-dot" style={{ animationDelay: '0.16s' }} />
                  <span className="w-2 h-2 rounded-full bg-[#A855F7] zoya-dot" style={{ animationDelay: '0.32s' }} />
                </div>
              </div>
            )}

            <div ref={endRef} />
          </>
        )}
      </div>

      {/* Composer */}
      <div className="p-3 sm:p-4 border-t border-white/[0.08] bg-[#151027]">
        {attachment && (
          <div className="mb-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#1D1730] border border-[#A855F7]/30 text-xs text-white">
            <img
              src={attachment.previewUrl}
              alt={attachment.name}
              className="w-7 h-7 rounded-lg object-cover"
            />
            <span className="max-w-[180px] truncate">{attachment.name}</span>
            <button
              type="button"
              onClick={() => setAttachment(null)}
              aria-label="Remove attachment"
              className="text-[#A49AB8] hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {attachError && <p className="mb-2 text-xs text-rose-300">{attachError}</p>}

        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 p-1.5 rounded-2xl bg-[#090714] border border-white/12 focus-within:border-[#A855F7]/60 transition-colors"
        >
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label="Attach image"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#A49AB8] hover:text-white hover:bg-white/5 shrink-0"
          >
            <Paperclip className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Write a message to Piyu…"
            className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder:text-[#A49AB8]/70 px-1 focus:outline-none"
          />
          <button
            type="button"
            onClick={onOpenVoice}
            aria-label="Open voice assistant"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#C084FC] hover:bg-[#A855F7]/15 shrink-0"
          >
            <Mic className="w-4 h-4" />
          </button>
          <button
            type="submit"
            disabled={(!inputText.trim() && !attachment) || sendingText}
            aria-label="Send message"
            className="min-w-[44px] min-h-[44px] rounded-xl zoya-glow-btn text-white flex items-center justify-center disabled:opacity-40 shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
