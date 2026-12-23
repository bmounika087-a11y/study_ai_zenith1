import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Send, Square, Volume2 } from 'lucide-react';
import {
  SUBJECTS,
  getLanguageMeta,
  getSubjectById,
  sanitizeTutorHistory,
  type AppLanguage,
} from '../shared/catalog';
import { askTutor, synthesizeVoice, transcribeVoice } from '../lib/api';
import { saveTutorMessage, type StudentProfileDoc } from '../lib/firebase';
import { AssistantAvatar, type AssistantMood } from './AssistantAvatar';

type VoicePhase = 'idle' | 'recording' | 'transcribing' | 'thinking' | 'speaking';
type VoiceName = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

interface VoiceTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface VoiceAssistantViewProps {
  profile: StudentProfileDoc;
  language: AppLanguage;
  onSelectSubject: (subjectId: string) => Promise<void>;
}

const VOICE_OPTIONS: VoiceName[] = ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'];

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read audio clip.'));
    reader.readAsDataURL(blob);
  });
}

export function VoiceAssistantView({
  profile,
  language,
  onSelectSubject,
}: VoiceAssistantViewProps) {
  const subject = getSubjectById(profile.selectedSubjectId);
  const [phase, setPhase] = useState<VoicePhase>('idle');
  const [voice, setVoice] = useState<VoiceName>('Kore');
  const [typedInput, setTypedInput] = useState('');
  const [turns, setTurns] = useState<VoiceTurn[]>([]);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    };
  }, []);

  const stopAudio = () => {
    audioRef.current?.pause();
    audioRef.current = null;
    if (phase === 'speaking') setPhase('idle');
  };

  const runVoiceExchange = async (userText: string) => {
    const clean = userText.trim();
    if (!clean) {
      setPhase('idle');
      return;
    }

    setError(null);
    setPhase('thinking');

    const userTurn: VoiceTurn = { id: `u-${Date.now()}`, role: 'user', text: clean };
    const nextTurns = [...turns, userTurn];
    setTurns(nextTurns);

    try {
      void saveTutorMessage(profile.uid, {
        subjectId: profile.selectedSubjectId,
        role: 'user',
        content: clean,
        topic: 'Voice Session',
        language,
      }).catch(() => {});

      const { reply } = await askTutor({
        subjectId: profile.selectedSubjectId,
        topic: 'Spoken Study Session',
        learningGoal: profile.learningGoal,
        language,
        teachingStyle: 'simple',
        message: clean,
        history: sanitizeTutorHistory(
          turns.map((t) => ({ role: t.role, content: t.text })),
          6,
        ),
      });

      const assistantTurn: VoiceTurn = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: reply,
      };
      setTurns((prev) => [...prev, assistantTurn]);

      void saveTutorMessage(profile.uid, {
        subjectId: profile.selectedSubjectId,
        role: 'assistant',
        content: reply,
        topic: 'Voice Session',
        language,
      }).catch(() => {});

      setPhase('speaking');
      const { audioBase64, mimeType } = await synthesizeVoice({
        text: reply,
        voice,
        language,
      });
      const audio = new Audio(`data:${mimeType};base64,${audioBase64}`);
      audioRef.current = audio;
      audio.onended = () => setPhase('idle');
      audio.onerror = () => {
        setPhase('idle');
        setError('Playback failed, though the answer is displayed below.');
      };
      await audio.play();
    } catch (err) {
      setPhase('idle');
      setError(err instanceof Error ? err.message : 'Voice assistant request failed.');
    }
  };

  const handleMicToggle = async () => {
    if (phase === 'speaking') {
      stopAudio();
      return;
    }
    if (phase === 'recording') {
      recorderRef.current?.stop();
      return;
    }
    if (phase !== 'idle') return;

    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size < 200) {
          setPhase('idle');
          return;
        }
        setPhase('transcribing');
        try {
          const audioBase64 = await blobToBase64(blob);
          const { transcript } = await transcribeVoice({
            audioBase64,
            mimeType: blob.type || 'audio/webm',
            language,
          });
          if (!transcript) {
            setPhase('idle');
            setError('I could not hear a question clearly. Try speaking closer to the mic.');
            return;
          }
          await runVoiceExchange(transcript);
        } catch (err) {
          setPhase('idle');
          setError(err instanceof Error ? err.message : 'Could not transcribe recording.');
        }
      };

      recorder.start();
      setPhase('recording');
    } catch {
      setPhase('idle');
      setError('Microphone access was blocked. You can type a question below to hear a spoken answer.');
    }
  };

  const handleReplay = async (text: string) => {
    stopAudio();
    setError(null);
    setPhase('speaking');
    try {
      const { audioBase64, mimeType } = await synthesizeVoice({ text, voice, language });
      const audio = new Audio(`data:${mimeType};base64,${audioBase64}`);
      audioRef.current = audio;
      audio.onended = () => setPhase('idle');
      audio.onerror = () => setPhase('idle');
      await audio.play();
    } catch (err) {
      setPhase('idle');
      setError(err instanceof Error ? err.message : 'Could not replay voice audio.');
    }
  };

  const mood: AssistantMood =
    phase === 'recording'
      ? 'listening'
      : phase === 'transcribing' || phase === 'thinking'
        ? 'thinking'
        : phase === 'speaking'
          ? 'speaking'
          : 'idle';

  const langMeta = getLanguageMeta(language);
  const phaseLabel: Record<VoicePhase, string> = {
    idle:
      language === 'te'
        ? 'మైక్రోఫోన్ నొక్కి తెలుగు లేదా ఇంగ్లీష్‌లో అడగండి'
        : language === 'hi'
          ? 'माइक्रोफ़ोन दबाकर हिन्दी या अंग्रेज़ी में पूछें'
          : language === 'ta'
            ? 'மைக்ரோஃபோனைத் தட்டி தமிழ் அல்லது ஆங்கிலத்தில் கேளுங்கள்'
            : 'Tap Talk to ask a question out loud',
    recording: 'Listening — tap Stop when finished',
    transcribing: 'Transcribing your question...',
    thinking: 'Preparing a clear explanation...',
    speaking: 'Speaking — tap Stop to pause audio',
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-white/90 backdrop-blur-md border border-fuchsia-100/90 shadow-sm shadow-fuchsia-950/5 rounded-2xl overflow-hidden text-center">
        <div className="study-hero-voice px-6 py-6 sm:px-10 text-white relative overflow-hidden flex flex-wrap items-center justify-between gap-4 text-left">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 w-48 h-48 rounded-full bg-fuchsia-300/20 blur-2xl"
          />
          <div className="relative z-10">
            <p className="text-xs font-semibold text-fuchsia-100 mb-1">
              Multilingual Audio Tutoring
            </p>
            <h1 className="font-display text-2xl font-bold text-white">
              Voice Study Assistant
            </h1>
            <p className="text-xs text-fuchsia-50/90 mt-1">
              Spoken tutoring in {subject.name} · {langMeta.nativeLabel} ({langMeta.speechCode})
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2">
            <select
              value={profile.selectedSubjectId}
              onChange={(e) => void onSelectSubject(e.target.value)}
              aria-label="Voice session subject"
              className="px-3 py-2 rounded-xl border border-white/30 bg-white/95 text-xs font-medium text-slate-900"
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={voice}
              onChange={(e) => setVoice(e.target.value as VoiceName)}
              aria-label="Tutor voice"
              className="px-3 py-2 rounded-xl border border-white/30 bg-white/95 text-xs font-medium text-slate-900"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v} value={v}>
                  Voice: {v}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="p-6 sm:p-10 space-y-8">
        {/* Friendly Animated AI Assistant Character */}
        <div className="flex flex-col items-center justify-center py-4 gap-5">
          <AssistantAvatar mood={mood} size="lg" />

          <button
            type="button"
            onClick={() => void handleMicToggle()}
            disabled={phase === 'transcribing' || phase === 'thinking'}
            className={`inline-flex items-center gap-2.5 px-7 py-3 rounded-xl text-white text-sm font-semibold shadow-lg transition-all cursor-pointer disabled:opacity-65 ${
              phase === 'recording'
                ? 'bg-rose-600 shadow-rose-600/25'
                : 'bg-gradient-to-r from-fuchsia-700 to-indigo-700 shadow-fuchsia-700/25 hover:opacity-95 study-btn-lift'
            }`}
          >
            {phase === 'transcribing' || phase === 'thinking' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Processing...
              </>
            ) : phase === 'recording' || phase === 'speaking' ? (
              <>
                <Square className="w-4 h-4 fill-current" />
                Stop
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" />
                Tap to Speak
              </>
            )}
          </button>

          <p className="text-sm font-medium text-slate-600">{phaseLabel[phase]}</p>
        </div>

        {/* One-Click Voice Quick Actions */}
        <div className="max-w-xl mx-auto flex flex-wrap items-center justify-center gap-2">
          {[
            {
              label:
                language === 'te'
                  ? 'త్వరిత సారాంశం'
                  : language === 'hi'
                    ? 'त्वरित सारांश'
                    : language === 'ta'
                      ? 'சுருக்கமான பார்வை'
                      : 'Quick Summary',
              prompt:
                language === 'te'
                  ? `${subject.name} లోని ముఖ్య అంశాన్ని (${subject.topics[0]}) 4 చిన్న వాక్యాలలో సంక్షిప్తంగా వివరించండి.`
                  : language === 'hi'
                    ? `${subject.name} के मुख्य विषय (${subject.topics[0]}) का 4 छोटे वाक्यों में सार बताइए।`
                    : language === 'ta'
                      ? `${subject.name} இன் முக்கிய தலைப்பை (${subject.topics[0]}) 4 சிறிய வாக்கியங்களில் சுருக்கமாக விளக்குங்கள்.`
                      : `Give me a crisp 4-sentence quick summary of ${subject.topics[0]} in ${subject.name}.`,
            },
            {
              label:
                language === 'te'
                  ? 'సులభంగా చెప్పు'
                  : language === 'hi'
                    ? 'सरल भाषा में'
                    : language === 'ta'
                      ? 'எளிதாக விளக்கு'
                      : 'Explain Simply',
              prompt:
                language === 'te'
                  ? `${subject.topics[0]} అంటే ఏమిటో చాలా సులభమైన భాషలో వివరించండి.`
                  : language === 'hi'
                    ? `${subject.topics[0]} को ऐसे समझाइए जैसे मैं इसे पहली बार सुन रहा हूँ।`
                    : language === 'ta'
                      ? `${subject.topics[0]} என்றால் என்ன என்பதை முதல் முறை கேட்பவருக்கு விளக்குவது போல எளிதாகச் சொல்லுங்கள்.`
                      : `Explain ${subject.topics[0]} like I am hearing it for the first time.`,
            },
            {
              label:
                language === 'te'
                  ? '2 ఉదాహరణలు'
                  : language === 'hi'
                    ? '2 उदाहरण'
                    : language === 'ta'
                      ? '2 எடுத்துக்காட்டுகள்'
                      : '2 Examples',
              prompt:
                language === 'te'
                  ? `${subject.topics[0]} కోసం 2 రోజువారీ జీవిత ఉదాహరణలు ఇవ్వండి.`
                  : language === 'hi'
                    ? `${subject.topics[0]} के 2 सरल दैनिक जीवन के उदाहरण दीजिए।`
                    : language === 'ta'
                      ? `${subject.topics[0]} க்கு 2 எளிய அன்றாட வாழ்க்கை எடுத்துக்காட்டுகள் கொடுங்கள்.`
                      : `Give me 2 simple real-world examples of ${subject.topics[0]}.`,
            },
            {
              label:
                language === 'te'
                  ? 'ముఖ్య సూత్రాలు'
                  : language === 'hi'
                    ? 'मुख्य नियम'
                    : language === 'ta'
                      ? 'முக்கிய விதிகள்'
                      : 'Key Rules',
              prompt:
                language === 'te'
                  ? `${subject.topics[0]} లో తప్పకుండా గుర్తుంచుకోవాల్సిన 3 ముఖ్య సూత్రాలు చెప్పండి.`
                  : language === 'hi'
                    ? `${subject.topics[0]} के लिए याद रखने योग्य 3 मुख्य नियम या सूत्र बताइए।`
                    : language === 'ta'
                      ? `${subject.topics[0]} இல் கட்டாயம் நினைவில் கொள்ள வேண்டிய 3 முக்கிய விதிகளைச் சொல்லுங்கள்.`
                      : `List the 3 must-remember rules or formulas for ${subject.topics[0]}.`,
            },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={phase !== 'idle'}
              onClick={() => void runVoiceExchange(preset.prompt)}
              className="px-3.5 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!typedInput.trim() || phase !== 'idle') return;
            const text = typedInput;
            setTypedInput('');
            void runVoiceExchange(text);
          }}
          className="max-w-xl mx-auto flex gap-2"
        >
          <input
            type="text"
            value={typedInput}
            onChange={(e) => setTypedInput(e.target.value)}
            maxLength={1000}
            placeholder={
              language === 'te'
                ? `${subject.name} గురించి తెలుగులో టైప్ చేసి వినండి...`
                : language === 'hi'
                  ? `${subject.name} के बारे में हिन्दी में लिखकर सुनें...`
                  : language === 'ta'
                    ? `${subject.name} பற்றி தமிழில் தட்டச்சு செய்து கேளுங்கள்...`
                    : `Or type a question about ${subject.name} to hear the answer...`
            }
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={!typedInput.trim() || phase !== 'idle'}
            className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-slate-800 disabled:opacity-45 cursor-pointer whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            Ask
          </button>
        </form>

        {error && (
          <div
            role="alert"
            className="max-w-xl mx-auto p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 text-left"
          >
            {error}
          </div>
        )}
        </div>
      </div>

      {turns.length > 0 && (
        <div className="bg-white/90 backdrop-blur-md border border-indigo-100/80 shadow-sm shadow-indigo-950/5 rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Session transcript
          </h2>
          <div className="space-y-3">
            {turns.map((turn) => (
              <div
                key={turn.id}
                className={`p-4 rounded-xl border text-sm leading-relaxed ${
                  turn.role === 'user'
                    ? 'bg-indigo-50/60 border-indigo-100 text-slate-900'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-indigo-700">
                    {turn.role === 'user' ? 'You' : 'StudyAI Assistant'}
                  </span>
                  {turn.role === 'assistant' && (
                    <button
                      type="button"
                      onClick={() => void handleReplay(turn.text)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-violet-700 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      Replay
                    </button>
                  )}
                </div>
                <p className="whitespace-pre-wrap">{turn.text}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
