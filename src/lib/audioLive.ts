// Real-time 16kHz PCM input capture & 24kHz gapless PCM output playback for Gemini Live
// Intentionally does NOT use browser SpeechSynthesis.

function float32ToInt16Base64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64PcmToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 0x8000;
  }
  return float32;
}

export class GeminiLiveAudioEngine {
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private nextStartTime = 0;
  private activeSources = new Set<AudioBufferSourceNode>();
  private outputAnalyser: AnalyserNode | null = null;
  private micLevel = 0;
  private isMuted = false;
  private voiceSpeed = 1;
  private voicePitchCents = 0;

  async startMic(onAudioChunk: (base64Pcm: string) => void): Promise<void> {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone access is not supported in this browser.');
    }

    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    this.inputCtx = new AudioContext({ sampleRate: 16000 });
    if (this.inputCtx.state === 'suspended') {
      await this.inputCtx.resume();
    }

    this.outputCtx = new AudioContext({ sampleRate: 24000 });
    if (this.outputCtx.state === 'suspended') {
      await this.outputCtx.resume();
    }
    this.outputAnalyser = this.outputCtx.createAnalyser();
    this.outputAnalyser.fftSize = 256;
    this.outputAnalyser.connect(this.outputCtx.destination);
    this.nextStartTime = this.outputCtx.currentTime;

    this.sourceNode = this.inputCtx.createMediaStreamSource(this.mediaStream);
    this.processor = this.inputCtx.createScriptProcessor(4096, 1, 1);

    this.processor.onaudioprocess = (event) => {
      if (this.isMuted) {
        this.micLevel = 0;
        return;
      }
      const data = event.inputBuffer.getChannelData(0);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        sum += data[i] * data[i];
      }
      this.micLevel = Math.min(1, Math.sqrt(sum / data.length) * 4.5);
      onAudioChunk(float32ToInt16Base64(data));
    };

    this.sourceNode.connect(this.processor);
    this.processor.connect(this.inputCtx.destination);
  }

  setMuted(muted: boolean) {
    this.isMuted = muted;
    if (muted) this.micLevel = 0;
  }

  setVoiceTuning(speed: number, pitchCents: number) {
    this.voiceSpeed = Math.min(1.25, Math.max(0.85, Number.isFinite(speed) ? speed : 1));
    this.voicePitchCents = Math.min(200, Math.max(-200, Number.isFinite(pitchCents) ? pitchCents : 0));
  }

  playChunk(base64Pcm: string) {
    if (!this.outputCtx || !this.outputAnalyser) return;
    if (this.outputCtx.state === 'suspended') {
      void this.outputCtx.resume();
    }

    const float32 = base64PcmToFloat32(base64Pcm);
    if (float32.length === 0) return;

    const audioBuffer = this.outputCtx.createBuffer(1, float32.length, 24000);
    audioBuffer.getChannelData(0).set(float32);

    const source = this.outputCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.playbackRate.value = this.voiceSpeed;
    source.detune.value = this.voicePitchCents;
    source.connect(this.outputAnalyser);

    // Effective duration accounts for both playbackRate and detune frequency shift
    const effectiveRate = Math.max(
      0.5,
      this.voiceSpeed * Math.pow(2, this.voicePitchCents / 1200)
    );
    const startAt = Math.max(this.outputCtx.currentTime + 0.02, this.nextStartTime);
    source.start(startAt);
    this.nextStartTime = startAt + audioBuffer.duration / effectiveRate;

    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
    };
  }

  interrupt() {
    for (const source of this.activeSources) {
      try {
        source.stop();
        source.disconnect();
      } catch {
        // Already stopped
      }
    }
    this.activeSources.clear();
    if (this.outputCtx) {
      this.nextStartTime = this.outputCtx.currentTime;
    }
  }

  isSpeaking(): boolean {
    return this.activeSources.size > 0;
  }

  getLevels(): { mic: number; output: number } {
    let output = 0;
    if (this.outputAnalyser && this.activeSources.size > 0) {
      const freq = new Uint8Array(this.outputAnalyser.frequencyBinCount);
      this.outputAnalyser.getByteTimeDomainData(freq);
      let sum = 0;
      for (let i = 0; i < freq.length; i++) {
        const v = (freq[i] - 128) / 128;
        sum += v * v;
      }
      output = Math.min(1, Math.sqrt(sum / freq.length) * 4.5);
    }
    return { mic: this.micLevel, output };
  }

  stop() {
    this.interrupt();
    this.micLevel = 0;
    try {
      this.processor?.disconnect();
      this.sourceNode?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    this.processor = null;
    this.sourceNode = null;

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }

    if (this.inputCtx) {
      void this.inputCtx.close();
      this.inputCtx = null;
    }
    if (this.outputCtx) {
      void this.outputCtx.close();
      this.outputCtx = null;
    }
    this.outputAnalyser = null;
  }
}
