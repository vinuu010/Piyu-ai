import { useEffect, useState } from 'react';
import { Check, Copy, Film, Info, Video } from 'lucide-react';

interface YouTubePack {
  titles: string[];
  description: string;
  hashtags: string[];
  keywords: string[];
  thumbnailConcepts: Array<{ headline: string; visualIdea: string }>;
  videoIdeas: string[];
  script: string;
}

interface InstagramPack {
  captions: string[];
  hashtags: string[];
  reelIdeas: Array<{ title: string; hook: string; concept: string }>;
  contentCalendar: Array<{ day: string; format: string; idea: string }>;
}

interface CreatorStudioViewProps {
  initialPlatform?: 'youtube' | 'instagram';
}

export function CreatorStudioView({ initialPlatform = 'youtube' }: CreatorStudioViewProps) {
  const [platform, setPlatform] = useState<'youtube' | 'instagram'>(initialPlatform);
  const [topic, setTopic] = useState('');
  const [audienceOrNiche, setAudienceOrNiche] = useState('');
  const [language, setLanguage] = useState('Hinglish');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ytPack, setYtPack] = useState<YouTubePack | null>(null);
  const [igPack, setIgPack] = useState<InstagramPack | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    setPlatform(initialPlatform);
  }, [initialPlatform]);

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked
    }
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!topic.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const endpoint = platform === 'youtube' ? '/api/youtube' : '/api/instagram';
      const payload =
        platform === 'youtube'
          ? { topic: topic.trim(), audience: audienceOrNiche.trim(), language }
          : { topic: topic.trim(), niche: audienceOrNiche.trim(), language };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Generation failed.');
      if (platform === 'youtube') setYtPack(data as YouTubePack);
      else setIgPack(data as InstagramPack);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate content.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6 animate-zoya-fade">
      <div className="rounded-3xl bg-[#151027]/90 border border-white/[0.08] p-6 sm:p-8 space-y-5 zoya-surface-bg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-white">
              {platform === 'youtube' ? 'YouTube Assistant' : 'Instagram Assistant'}
            </h2>
            <p className="text-sm text-[#A49AB8] mt-1">
              {platform === 'youtube'
                ? 'Generate titles, SEO descriptions, tags, thumbnails, ideas, and scripts.'
                : 'Generate captions, hashtags, Reels hooks, and 7-day content calendars.'}
            </p>
          </div>
          <div className="inline-flex p-1 rounded-xl bg-[#090714] border border-white/10 self-start">
            <button
              type="button"
              onClick={() => setPlatform('youtube')}
              className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                platform === 'youtube' ? 'zoya-gradient text-white' : 'text-[#A49AB8] hover:text-white'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              YouTube
            </button>
            <button
              type="button"
              onClick={() => setPlatform('instagram')}
              className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                platform === 'instagram' ? 'zoya-gradient text-white' : 'text-[#A49AB8] hover:text-white'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              Instagram
            </button>
          </div>
        </div>

        <form onSubmit={handleGenerate} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            required
            placeholder={
              platform === 'youtube'
                ? 'Video topic, e.g. Best AI tools for students'
                : 'Reel or post idea, e.g. Morning routine'
            }
            className="md:col-span-5 min-h-[48px] px-4 rounded-xl text-sm bg-[#090714] border border-white/10 text-white placeholder:text-[#A49AB8]/70 focus:outline-none focus:border-[#A855F7]/60"
          />
          <input
            type="text"
            value={audienceOrNiche}
            onChange={(e) => setAudienceOrNiche(e.target.value)}
            placeholder={platform === 'youtube' ? 'Target audience (optional)' : 'Account niche (optional)'}
            className="md:col-span-3 min-h-[48px] px-4 rounded-xl text-sm bg-[#090714] border border-white/10 text-white placeholder:text-[#A49AB8]/70 focus:outline-none focus:border-[#A855F7]/60"
          />
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            aria-label="Output language"
            className="md:col-span-2 min-h-[48px] px-3 rounded-xl text-sm bg-[#090714] border border-white/10 text-white focus:outline-none"
          >
            <option value="Hinglish">Hinglish</option>
            <option value="English">English</option>
            <option value="Hindi">Hindi</option>
            <option value="Marathi">Marathi</option>
            <option value="Gujarati">Gujarati</option>
            <option value="Tamil">Tamil</option>
          </select>
          <button
            type="submit"
            disabled={loading}
            className="md:col-span-2 min-h-[48px] px-4 rounded-xl zoya-glow-btn text-white text-sm font-semibold whitespace-nowrap disabled:opacity-50"
          >
            {loading ? 'Creating…' : 'Generate'}
          </button>
        </form>

        <div className="flex items-start gap-2.5 text-xs text-[#A49AB8] pt-1">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#C084FC]" />
          <p>
            {platform === 'youtube'
              ? 'Direct video upload & analytics require an authorized YouTube Data API OAuth connection. Piyu prepares ready-to-review upload packets securely.'
              : 'Direct publishing & account insights require an authorized Instagram Graph API connection. Piyu never asks for or stores passwords.'}
          </p>
        </div>

        {error && <p className="text-sm text-rose-300">{error}</p>}
      </div>

      {platform === 'youtube' && ytPack && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-3xl bg-[#1D1730]/85 border border-white/[0.08] p-6 space-y-4">
            <h3 className="text-base font-semibold text-white">Title Ideas</h3>
            <ul className="divide-y divide-white/[0.06]">
              {ytPack.titles.map((title, i) => (
                <li key={i} className="py-3 flex items-start justify-between gap-3">
                  <span className="text-sm text-white/95">{title}</span>
                  <button
                    type="button"
                    onClick={() => void copyText(`yt-t-${i}`, title)}
                    aria-label="Copy title"
                    className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#A49AB8] hover:text-white hover:bg-white/10 shrink-0"
                  >
                    {copiedKey === `yt-t-${i}` ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                </li>
              ))}
            </ul>
            <div className="pt-2 space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-white">Hashtags & Keywords</h4>
                <button
                  type="button"
                  onClick={() => void copyText('yt-tags', [...ytPack.hashtags, ...ytPack.keywords].join(' '))}
                  className="text-xs text-[#C084FC] hover:underline"
                >
                  {copiedKey === 'yt-tags' ? 'Copied' : 'Copy all'}
                </button>
              </div>
              <p className="text-xs text-[#E9D5FF] leading-relaxed">{ytPack.hashtags.join('  ')}</p>
              <p className="text-xs text-[#A49AB8] leading-relaxed">
                Keywords: {ytPack.keywords.join(' · ')}
              </p>
            </div>
          </div>

          <div className="rounded-3xl bg-[#1D1730]/85 border border-white/[0.08] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">SEO Description</h3>
              <button
                type="button"
                onClick={() => void copyText('yt-desc', ytPack.description)}
                className="min-h-[36px] px-3 rounded-lg text-xs border border-white/15 text-white"
              >
                {copiedKey === 'yt-desc' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="text-sm text-white/90 whitespace-pre-wrap leading-relaxed">
              {ytPack.description}
            </p>
          </div>

          <div className="rounded-3xl bg-[#1D1730]/85 border border-white/[0.08] p-6 space-y-4">
            <h3 className="text-base font-semibold text-white">Thumbnail Concepts</h3>
            <div className="space-y-4">
              {ytPack.thumbnailConcepts.map((c, i) => (
                <div key={i} className="pb-3 border-b last:border-b-0 border-white/[0.06]">
                  <p className="text-sm font-semibold text-[#E9D5FF]">{c.headline}</p>
                  <p className="text-xs text-[#A49AB8] mt-1">{c.visualIdea}</p>
                </div>
              ))}
            </div>
            <h4 className="text-sm font-semibold text-white pt-2">Follow-Up Video Ideas</h4>
            <ul className="space-y-1.5 text-sm text-[#A49AB8] list-disc pl-5">
              {ytPack.videoIdeas.map((idea, i) => (
                <li key={i}>{idea}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-3xl bg-[#1D1730]/85 border border-white/[0.08] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Script Outline</h3>
              <button
                type="button"
                onClick={() => void copyText('yt-script', ytPack.script)}
                className="min-h-[36px] px-3 rounded-lg text-xs border border-white/15 text-white"
              >
                {copiedKey === 'yt-script' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="text-sm text-white/90 whitespace-pre-wrap leading-relaxed">
              {ytPack.script}
            </p>
          </div>
        </div>
      )}

      {platform === 'instagram' && igPack && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-3xl bg-[#1D1730]/85 border border-white/[0.08] p-6 space-y-4">
            <h3 className="text-base font-semibold text-white">Captions</h3>
            <div className="space-y-4">
              {igPack.captions.map((cap, i) => (
                <div key={i} className="pb-4 border-b last:border-b-0 border-white/[0.06] flex items-start justify-between gap-3">
                  <p className="text-sm text-white/90 whitespace-pre-wrap leading-relaxed">{cap}</p>
                  <button
                    type="button"
                    onClick={() => void copyText(`ig-cap-${i}`, cap)}
                    aria-label="Copy caption"
                    className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#A49AB8] hover:text-white hover:bg-white/10 shrink-0"
                  >
                    {copiedKey === `ig-cap-${i}` ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              ))}
            </div>
            <div className="pt-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-white">Hashtags</h4>
                <button
                  type="button"
                  onClick={() => void copyText('ig-tags', igPack.hashtags.join(' '))}
                  className="text-xs text-[#C084FC] hover:underline"
                >
                  {copiedKey === 'ig-tags' ? 'Copied' : 'Copy all'}
                </button>
              </div>
              <p className="text-xs text-[#E9D5FF] leading-relaxed">{igPack.hashtags.join('  ')}</p>
            </div>
          </div>

          <div className="rounded-3xl bg-[#1D1730]/85 border border-white/[0.08] p-6 space-y-4">
            <h3 className="text-base font-semibold text-white">Reels Ideas & Hooks</h3>
            <div className="space-y-4">
              {igPack.reelIdeas.map((r, i) => (
                <div key={i} className="pb-3 border-b last:border-b-0 border-white/[0.06] space-y-1">
                  <p className="text-sm font-semibold text-white">{r.title}</p>
                  <p className="text-xs text-[#C084FC]">Hook: “{r.hook}”</p>
                  <p className="text-xs text-[#A49AB8]">{r.concept}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2 rounded-3xl bg-[#1D1730]/85 border border-white/[0.08] p-6 space-y-4 overflow-x-auto">
            <h3 className="text-base font-semibold text-white">7-Day Content Calendar</h3>
            <table className="w-full text-left border-collapse min-w-[520px]">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs font-medium text-[#A49AB8]">
                  <th className="py-2.5 pr-4">Day</th>
                  <th className="py-2.5 pr-4">Format</th>
                  <th className="py-2.5">Idea</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {igPack.contentCalendar.map((row, i) => (
                  <tr key={i}>
                    <td className="py-3 pr-4 font-semibold tabular-nums whitespace-nowrap text-white">
                      {row.day}
                    </td>
                    <td className="py-3 pr-4 text-xs text-[#C084FC] whitespace-nowrap">{row.format}</td>
                    <td className="py-3 text-white/90">{row.idea}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
