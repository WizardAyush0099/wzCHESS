import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import {
  ArrowLeft, ArrowRight, BookOpen, Brain, Check, ChevronLeft, ChevronRight, Clock3, Compass, GraduationCap, Info, Lightbulb, MessageSquare,
  Pause, Play, RefreshCw, RotateCcw, Search, Send, Sparkles, Sprout, Swords, Target, Trophy, X, Zap, type LucideIcon,
} from 'lucide-react';
import { launchGame } from '../lib/activeGame';
import { coachToProfile, LEGENDS, legendToProfile } from '../data/legends';
import { getTimeControl } from '../lib/chess';
import type { BotProfile } from '../types';
import { useAuth } from '../lib/auth';
import { useDB } from '../lib/useDB';
import { useStockfish } from '../lib/useEngine';
import { LESSONS, LESSON_BY_ID, COACHES, COACH_BY_ID, type Coach, type DemoStep, type Lesson } from '../data/learn';
import { coachLine } from '../data/coachTalk';
import { ENDGAME_POSITIONS, type EndgamePosition } from '../data/endgames';
import { completeCoachStep } from '../lib/services';
import { buildImprovementReport, getUserGames, puzzleSummary, reviewInsights, summarizeGames } from '../lib/stats';
import { START_FEN, formatDate } from '../lib/chess';
import ChessBoard from '../components/Board';
import { Avatar, EmptyState, Field, Modal, Notice, PageHeader, ProgressBar, Segmented, Spinner, StatCard } from '../components/ui';

const COACH_ICONS: Record<string, LucideIcon> = { Sprout, Zap, BookOpen, Compass, Search, Brain };

/* ------------------------------ Demo board ------------------------------ */

function buildDemoPositions(step: DemoStep): { fens: string[]; sans: string[]; fromTo: ({ from: string; to: string } | null)[]; error: string | null } {
  const fens = [step.fen];
  const sans: string[] = [];
  const fromTo: ({ from: string; to: string } | null)[] = [null];
  try {
    const c = new Chess(step.fen);
    for (const raw of step.moves) {
      let m = null;
      try {
        m = step.format === 'uci'
          ? c.move({ from: raw.slice(0, 2), to: raw.slice(2, 4), promotion: raw[4] || undefined })
          : c.move(raw);
      } catch { m = null; }
      if (!m) return { fens, sans, fromTo, error: `Demo stopped at ${raw}: the move is not legal from this position.` };
      sans.push(m.san);
      fens.push(c.fen());
      fromTo.push({ from: m.from, to: m.to });
    }
    return { fens, sans, fromTo, error: null };
  } catch {
    return { fens, sans, fromTo, error: 'The demo position is not valid.' };
  }
}

function DemoBoard({ step, autoPlay = false }: { step: DemoStep; autoPlay?: boolean }) {
  const { user } = useAuth();
  const db = useDB();
  const prefs = user ? db.preferences[user.id] : null;
  const demo = useMemo(() => buildDemoPositions(step), [step.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(autoPlay && demo.fens.length > 1);
  const last = demo.fens.length - 1;

  useEffect(() => {
    if (!playing) return;
    if (idx >= last) { setPlaying(false); return; }
    const t = window.setTimeout(() => setIdx((i) => Math.min(last, i + 1)), 900);
    return () => window.clearTimeout(t);
  }, [playing, idx, last]);

  const turn = demo.fens[idx].split(' ')[1] === 'b' ? 'Black' : 'White';
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <span className="badge badge-brand">Interactive board demo</span>
        <span className="text-[11.5px] font-bold text-muted">Move {idx} of {last}{idx === last && last > 0 ? ' · final position' : ''}</span>
      </div>
      <ChessBoard fen={demo.fens[idx]} orientation="white" lastMove={demo.fromTo[idx]} movableColor="none" showCoordinates={prefs?.showCoordinates ?? true} showLegalMoves={false} pieceSet={prefs?.pieceSet ?? 'cburnett'} boardTheme={prefs?.boardTheme ?? 'wz-green'} animate={prefs?.animations ?? true} />
      {demo.error && <div className="mt-2 text-[12px] font-semibold text-danger">{demo.error}</div>}
      <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
        <div className="flex items-center gap-1.5">
          <button type="button" className="btn btn-secondary btn-icon btn-sm" onClick={() => { setPlaying(false); setIdx(0); }} disabled={idx === 0} aria-label="First position"><ChevronLeft size={15} /><span className="sr-only">First</span></button>
          <button type="button" className="btn btn-secondary btn-icon btn-sm" onClick={() => { setPlaying(false); setIdx((i) => Math.max(0, i - 1)); }} disabled={idx === 0} aria-label="Previous move"><ChevronLeft size={16} /></button>
          <button type="button" className="btn btn-primary btn-icon btn-sm" onClick={() => { if (idx >= last) setIdx(0); setPlaying((p) => !p); }} disabled={last === 0} aria-label={playing ? 'Pause demo' : 'Play demo'}>{playing ? <Pause size={15} /> : <Play size={15} />}</button>
          <button type="button" className="btn btn-secondary btn-icon btn-sm" onClick={() => { setPlaying(false); setIdx((i) => Math.min(last, i + 1)); }} disabled={idx === last} aria-label="Next move"><ChevronRight size={16} /></button>
          <button type="button" className="btn btn-secondary btn-sm ml-1" onClick={() => { setPlaying(false); setIdx(last); }} disabled={idx === last}>End</button>
        </div>
        <span className="badge">{turn} to move</span>
      </div>
      {demo.sans.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {demo.sans.map((san, i) => (
            <button key={i} type="button" onClick={() => { setPlaying(false); setIdx(i + 1); }} className={`chip !text-[12px] font-mono ${idx === i + 1 ? 'chip-active' : ''}`}>{i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}{san}</button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Lessons list ------------------------------ */

const CATEGORIES = ['All', 'Basics', 'Tactics', 'Openings', 'Endgames', 'Strategy'] as const;
const LEVELS = ['All', 'Beginner', 'Intermediate', 'Advanced'] as const;

export function LessonsPage() {
  const { user } = useAuth();
  const db = useDB();
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const [level, setLevel] = useState<(typeof LEVELS)[number]>('All');
  const [query, setQuery] = useState('');
  if (!user) return null;

  const progress = db.coachProgress.filter((p) => p.userId === user.id);
  const completedIds = new Set(progress.filter((p) => p.completed).map((p) => p.lessonId));
  const totalMinutes = LESSONS.filter((l) => !completedIds.has(l.id)).reduce((s, l) => s + l.minutes, 0);
  const totalSteps = LESSONS.reduce((s, l) => s + l.steps.length, 0);
  const doneSteps = LESSONS.reduce((s, l) => s + (progress.find((p) => p.lessonId === l.id && p.coachId === l.coachId)?.completedSteps.length ?? 0), 0);

  const filtered = LESSONS.filter((l) => {
    if (category !== 'All' && l.category !== category) return false;
    if (level !== 'All' && l.level !== level) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      if (!`${l.title} ${l.summary} ${l.category} ${l.coachId}`.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="page">
      <PageHeader eyebrow="Lessons" title="Learn chess properly, step by step." subtitle="Short interactive lessons with a board you control, clear explanations and quick quizzes. Every lesson is free, and your progress is saved as you go." actions={<Link to="/coaches" className="btn btn-secondary"><MessageSquare size={15} /> Ask a coach</Link>} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
        <StatCard label="Lessons completed" value={`${completedIds.size}/${LESSONS.length}`} sub="Across all categories" icon={<GraduationCap size={17} />} accent="var(--brand)" />
        <StatCard label="Steps completed" value={`${doneSteps}/${totalSteps}`} sub="Demos and quizzes finished" icon={<Check size={17} />} accent="var(--info)" />
        <StatCard label="Minutes remaining" value={totalMinutes} sub="For the lessons you have not completed" icon={<Clock3 size={17} />} accent="var(--gold)" />
        <StatCard label="Coaches" value={COACHES.length} sub="Including your review coach, Arjun" icon={<MessageSquare size={17} />} accent="var(--brand)" />
      </div>

      <div className="card p-4 mb-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((c) => <button key={c} type="button" onClick={() => setCategory(c)} className={`chip ${category === c ? 'chip-active' : ''}`}>{c}</button>)}
        </div>
        <div className="grid md:grid-cols-[minmax(0,1fr)_280px] gap-3 items-center">
          <div className="relative"><Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" /><input className="input pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search lessons by title or topic…" aria-label="Search lessons" /></div>
          <Segmented value={level} onChange={setLevel} options={LEVELS.map((l) => ({ value: l, label: l }))} />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={<Search size={22} />} title="No lessons match your filters" text="Try another category, level or a shorter search." action={<button type="button" className="btn btn-secondary btn-sm" onClick={() => { setCategory('All'); setLevel('All'); setQuery(''); }}>Clear filters</button>} /></div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((l) => {
            const p = progress.find((x) => x.lessonId === l.id && x.coachId === l.coachId);
            const done = p?.completedSteps.length ?? 0;
            const pct = Math.min(100, (done / Math.max(1, l.steps.length)) * 100);
            const complete = completedIds.has(l.id);
            const coach = COACH_BY_ID[l.coachId];
            return (
              <article key={l.id} className="card card-pad flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="badge badge-brand">{l.category}</span>
                  <span className="badge">{l.level} · {l.minutes} min</span>
                </div>
                <div>
                  <h3 className="font-extrabold text-[16px] tracking-tight leading-snug">{l.title}</h3>
                  <p className="text-[12.5px] text-muted mt-1.5 leading-relaxed">{l.summary}</p>
                </div>
                <div className="flex items-center gap-2 text-[11.5px] text-muted"><span className="w-2 h-2 rounded-full" style={{ background: coach?.accent ?? 'var(--brand)' }} /> with {coach?.name ?? 'Coach'} · {coach?.title}</div>
                <div className="mt-auto">
                  <div className="flex items-center justify-between text-[11.5px] text-muted mb-1.5"><span>{l.steps.length} steps</span><span className="font-bold">{complete ? 'Completed' : done > 0 ? `${done}/${l.steps.length} done` : 'Not started'}</span></div>
                  <ProgressBar value={pct} />
                  <Link to={`/lessons/${l.id}`} className={`btn ${complete ? 'btn-secondary' : done > 0 ? 'btn-primary' : 'btn-secondary'} btn-sm w-full mt-3`}>{complete ? <><Check size={14} /> Review lesson</> : done > 0 ? <>Continue lesson <ArrowRight size={14} /></> : <>Start lesson <ArrowRight size={14} /></>}</Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ Lesson detail ------------------------------ */

function Quiz({ question, onCorrect }: { question: NonNullable<DemoStep['question']>; onCorrect: () => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const correct = picked === question.answer;
  return (
    <div className="rounded-2xl border border-line bg-surface2 px-4 py-3.5">
      <div className="flex items-start gap-2.5 mb-3"><span className="w-6 h-6 rounded-lg bg-brandsoft text-brandink grid place-items-center flex-none"><Brain size={14} /></span><div className="font-extrabold text-[14px] leading-snug">{question.prompt}</div></div>
      <div className="flex flex-col gap-1.5">
        {question.options.map((opt, i) => {
          const isPicked = picked === i;
          const style = picked === null ? 'border-line bg-surface hover:border-linestrong' : i === question.answer ? 'border-brand/60 bg-brandsoft text-brandink' : isPicked ? 'border-danger/50 bg-danger/10 text-ink' : 'border-line bg-surface opacity-60';
          return (
            <button key={i} type="button" disabled={correct} onClick={() => { setPicked(i); if (i === question.answer) onCorrect(); }} className={`text-left rounded-xl border px-3.5 py-2.5 text-[13px] font-semibold transition-colors flex items-center justify-between gap-2 ${style}`}>
              <span>{opt}</span>
              {picked !== null && i === question.answer && <Check size={15} className="flex-none text-brand" />}
              {isPicked && i !== question.answer && <X size={15} className="flex-none text-danger" />}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className={`mt-3 rounded-xl px-3.5 py-2.5 text-[12.5px] leading-relaxed ${correct ? 'bg-brandsoft text-brandink' : 'bg-danger/10 text-ink'}`}>
          {correct ? <><b><Check size={13} className="inline mr-1" /> Correct.</b> {question.explain}</> : <><b>Not quite.</b> Try another answer — think about the main idea of the step.</>}
        </div>
      )}
    </div>
  );
}

export function LessonPage() {
  const { lessonId } = useParams();
  const { user } = useAuth();
  const db = useDB();
  const lesson: Lesson | undefined = lessonId ? LESSON_BY_ID[lessonId] : undefined;
  const [stepIndex, setStepIndex] = useState(0);
  const [quizPassed, setQuizPassed] = useState(false);
  const [justCompleted, setJustCompleted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setStepIndex(0); setQuizPassed(false); setJustCompleted(false); setNotice(null);
  }, [lessonId]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3000);
    return () => window.clearTimeout(t);
  }, [notice]);

  if (!user) return null;
  if (!lesson) {
    return <div className="page"><PageHeader eyebrow="Lessons" title="Lesson not found" subtitle="That lesson does not exist. Browse the lesson library to find a topic." /><Link to="/lessons" className="btn btn-primary self-start"><ArrowLeft size={15} /> All lessons</Link></div>;
  }
  const step = lesson.steps[stepIndex];
  const coach = COACH_BY_ID[lesson.coachId];
  const progress = db.coachProgress.find((p) => p.userId === user.id && p.lessonId === lesson.id && p.coachId === lesson.coachId);
  const completedSteps = new Set(progress?.completedSteps ?? []);
  const stepDone = completedSteps.has(step.id);
  const isLastStep = stepIndex === lesson.steps.length - 1;
  const doneCount = completedSteps.size;
  const lessonComplete = progress?.completed || doneCount >= lesson.steps.length;
  const nextLesson = LESSONS.find((l) => l.id !== lesson.id && l.category === lesson.category && !db.coachProgress.some((p) => p.userId === user.id && p.lessonId === l.id && p.completed)) ?? LESSONS.find((l) => l.id !== lesson.id);

  function completeCurrentStep() {
    if (!user || !lesson) return;
    const newly = completeCoachStep(user.id, lesson.coachId, lesson.id, step.id, lesson.steps.length);
    if (newly) { setJustCompleted(true); setNotice('Lesson complete! +20 XP — well done.'); }
    if (isLastStep) {
      setNotice(newly ? 'Lesson complete! +20 XP — well done.' : 'Final step complete. This lesson is finished.');
    } else {
      if (newly) setNotice(null);
      setStepIndex((i) => Math.min(lesson.steps.length - 1, i + 1));
      setQuizPassed(false);
    }
  }

  function selectStep(i: number) {
    if (!lesson) return;
    setStepIndex(i);
    setQuizPassed(completedSteps.has(lesson.steps[i].id));
  }

  const canFinish = !step.question || quizPassed || stepDone;

  return (
    <div className="page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to="/lessons" className="btn btn-secondary btn-sm"><ArrowLeft size={14} /> All lessons</Link>
        <div className="flex flex-wrap items-center gap-2"><span className="badge badge-brand">{lesson.category}</span><span className="badge">{lesson.level}</span><span className="badge"><Clock3 size={11} /> {lesson.minutes} min</span></div>
      </div>

      <div className="mt-3">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-brandink">Lesson {LESSONS.findIndex((l) => l.id === lesson.id) + 1} of {LESSONS.length}</div>
        <h1 className="font-display text-[clamp(23px,3vw,32px)] font-semibold leading-[1.08] tracking-tight mt-1.5">{lesson.title}</h1>
        <p className="text-[14px] text-muted mt-2 max-w-[70ch] leading-relaxed">{lesson.summary}</p>
      </div>

      {notice && <div className="rounded-xl border border-brand/40 bg-brandsoft px-4 py-2.5 text-[13px] font-semibold text-brandink flex items-center gap-2 animate-fade-up"><Check size={15} /> {notice}</div>}

      {lessonComplete && (
        <div className="card card-pad border-brand/40 bg-brandsoft/40 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3"><span className="w-10 h-10 rounded-2xl bg-brand text-white grid place-items-center flex-none"><Trophy size={19} /></span><div><div className="font-extrabold text-[14.5px]">Lesson complete — {lesson.title}</div><div className="text-[12.5px] text-muted mt-0.5">+20 XP bonus earned. Replay any step any time, or practise with {coach?.name}.</div></div></div>
          <div className="flex flex-wrap gap-1.5">{nextLesson && <Link to={`/lessons/${nextLesson.id}`} className="btn btn-primary btn-sm">Next lesson <ArrowRight size={13} /></Link>}<Link to={`/coaches/${lesson.coachId}`} className="btn btn-secondary btn-sm">Ask {coach?.name}</Link></div>
        </div>
      )}

      <div className="grid xl:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
        <div className="min-w-0 w-full max-w-[840px] mx-auto xl:mx-0 flex flex-col gap-4">
          <div className="card card-pad">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2"><span className="badge badge-brand">Step {stepIndex + 1} of {lesson.steps.length}</span>{stepDone && <span className="badge"><Check size={11} /> Completed</span>}</div>
              <div className="flex gap-1.5"><button type="button" className="btn btn-secondary btn-sm" onClick={() => selectStep(Math.max(0, stepIndex - 1))} disabled={stepIndex === 0}><ChevronLeft size={14} /> Previous</button></div>
            </div>
            <h2 className="font-extrabold text-[19px] tracking-tight">{step.title}</h2>
            <p className="text-[13.5px] text-inksoft leading-relaxed mt-2 mb-4">{step.text}</p>
            <DemoBoard step={step} />
            {step.question && (
              <div className="mt-4">
                <Quiz key={step.id} question={step.question} onCorrect={() => { setQuizPassed(true); if (user && lesson) completeCoachStep(user.id, lesson.coachId, lesson.id, step.id, lesson.steps.length); }} />
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-4 border-t border-line">
              <div className="text-[12px] text-muted">{step.question ? (quizPassed || stepDone ? 'Quiz answered correctly. You can continue.' : 'Answer the quiz correctly to complete this step.') : stepDone ? 'This step is already complete — replay it any time.' : 'Look at the board, then mark this step complete.'}</div>
              <button type="button" className="btn btn-primary" onClick={completeCurrentStep} disabled={!canFinish}>
                {stepDone ? (isLastStep ? 'Finish lesson' : 'Continue') : (isLastStep ? 'Complete lesson' : 'Complete step & continue')} <ArrowRight size={15} />
              </button>
            </div>
          </div>
          <div className="flex justify-between gap-2">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => selectStep(Math.max(0, stepIndex - 1))} disabled={stepIndex === 0}><ChevronLeft size={14} /> Previous step</button>
            {stepIndex < lesson.steps.length - 1 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => selectStep(stepIndex + 1)}>Skip to next step <ChevronRight size={14} /></button>}
          </div>
        </div>

        <aside className="flex flex-col gap-3.5 min-w-0 w-full max-w-[840px] mx-auto xl:mx-0">
          <div className="panel overflow-hidden">
            <div className="panel-head !py-3.5"><div className="panel-title">Lesson steps</div><span className="badge">{doneCount}/{lesson.steps.length} done</span></div>
            <div className="p-3.5">
              <ProgressBar value={(doneCount / Math.max(1, lesson.steps.length)) * 100} />
              <div className="flex flex-col gap-1.5 mt-3">
                {lesson.steps.map((s, i) => {
                  const done = completedSteps.has(s.id);
                  return (
                    <button key={s.id} type="button" onClick={() => selectStep(i)} className={`text-left rounded-xl border px-3.5 py-2.5 flex items-center gap-3 transition-colors ${i === stepIndex ? 'border-brand/50 bg-brandsoft/50' : 'border-line bg-surface hover:bg-surface2'}`}>
                      <span className={`w-6 h-6 rounded-lg grid place-items-center text-[11px] font-extrabold flex-none ${done ? 'bg-brand text-white' : i === stepIndex ? 'bg-surface border border-brand/50 text-brandink' : 'bg-surface2 text-muted'}`}>{done ? <Check size={13} /> : i + 1}</span>
                      <span className="min-w-0 flex-1"><span className="block text-[12.5px] font-bold truncate">{s.title}</span><span className="block text-[11px] text-muted">{s.question ? 'Board demo + quiz' : s.moves.length ? 'Board demo' : 'Reading step'}</span></span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          {coach && (
            <div className="card card-pad">
              <div className="flex items-center gap-3">
                <Avatar name={coach.name} color={coach.accent} size={42} />
                <div className="min-w-0"><div className="font-extrabold text-[14px]">{coach.name} · {coach.title}</div><div className="text-[11.5px] text-muted">{coach.tagline}</div></div>
              </div>
              <p className="text-[12.5px] text-muted mt-3 leading-relaxed">{coach.description}</p>
              <Link to={`/coaches/${coach.id}`} className="btn btn-secondary btn-sm mt-3"><MessageSquare size={13} /> Talk to {coach.name}</Link>
            </div>
          )}
          <Notice tone="neutral" icon={<Info size={15} />}>Board demos use real legal moves. Use play/pause or click any move chip to step through the idea at your own speed.</Notice>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------ Coaches list ------------------------------ */

function launchBotGame(profile: BotProfile, navigate: ReturnType<typeof useNavigate>, userName: string, opts: { coachId?: string; backTo?: string; backLabel?: string } = {}) {
  const elo = Number((profile.estimatedElo.match(/\d{3,4}/) ?? ['1200'])[0]);
  const isCoach = Boolean(opts.coachId);
  launchGame({
    mode: 'bot', variant: 'standard', bot: profile, playerColor: Math.random() < 0.5 ? 'w' : 'b', playerName: userName,
    opponentName: profile.name, opponentAvatar: null, botId: profile.id,
    timeControl: getTimeControl('unlimited'), hintsDefault: isCoach, save: true, rated: true, opponentElo: elo,
    coachId: opts.coachId, unlimitedUndo: true, blunderTakeback: true,
    contextLabel: `${isCoach ? 'Coach game' : 'Legend game'} · ${profile.name}`, backTo: opts.backTo ?? '/coaches', backLabel: opts.backLabel ?? 'Back',
  });
  navigate('/game');
}

export function CoachesPage() {
  const { user } = useAuth();
  const db = useDB();
  const navigate = useNavigate();
  if (!user) return null;
  const progress = db.coachProgress.filter((p) => p.userId === user.id && p.completed);
  return (
    <div className="page">
      <PageHeader eyebrow="Coaches" title="Play a coach. Learn every move." subtitle="Play a full game against a coach or a chess legend. They talk to you while you play. If you blunder, you get the move back. Takebacks are unlimited." />

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {COACHES.map((c) => {
          const Icon = COACH_ICONS[c.icon] ?? Brain;
          const done = c.lessonIds.filter((id) => progress.some((p) => p.lessonId === id && p.coachId === c.id)).length;
          return (
            <article key={c.id} className="card card-pad flex flex-col gap-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-12 h-12 rounded-2xl grid place-items-center text-white flex-none" style={{ background: c.accent }}><Icon size={22} /></span>
                  <div><div className="font-extrabold text-[17px] tracking-tight">{c.name}</div><div className="text-[11.5px] font-bold uppercase tracking-wider text-muted">{c.title}</div></div>
                </div>
                {c.usesGameHistory && <span className="badge badge-brand"><Search size={10} /> Uses your games</span>}
              </div>
              <div className="text-[13.5px] font-semibold leading-snug">{c.tagline}</div>
              <p className="text-[12.5px] text-muted leading-relaxed">{c.description}</p>
              <div className="flex flex-wrap gap-1.5"><span className="badge">{c.difficulty}</span><span className="badge">{c.lessonIds.length} lesson{c.lessonIds.length === 1 ? '' : 's'} · {done} done</span></div>
              <div className="flex flex-wrap gap-2 mt-auto pt-1">
                <button type="button" className="btn btn-primary btn-sm flex-1" onClick={() => launchBotGame(coachToProfile(c), navigate, user.displayName, { coachId: c.id })}><Swords size={13} /> Play {c.name}</button>
                <Link to={`/coaches/${c.id}`} className="btn btn-secondary btn-sm"><MessageSquare size={13} /> Chat</Link>
                <Link to={`/lessons/${c.demoLessonId}`} className="btn btn-ghost btn-sm"><Play size={13} /> Lessons</Link>
              </div>
            </article>
          );
        })}
      </div>

      <section>
        <div className="mb-3">
          <h2 className="text-[19px] font-extrabold tracking-tight">Play the legends</h2>
          <p className="text-[13px] text-muted mt-0.5">Real-life greats, tuned to a similar strength and style. Every legend talks during the game.</p>
        </div>
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {LEGENDS.map((l) => (
            <article key={l.id} className="card card-pad flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <span className="w-12 h-12 rounded-2xl grid place-items-center text-[24px] flex-none border" style={{ background: `${l.accent}1c`, borderColor: `${l.accent}44` }} aria-hidden="true">{l.flag}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap"><h3 className="text-[16.5px] font-extrabold tracking-tight">{l.name}</h3><span className="badge badge-gold">{l.peakElo}</span></div>
                  <div className="text-[11.5px] text-muted mt-0.5">{l.country} · {l.years}</div>
                </div>
              </div>
              <div className="text-[13px] font-semibold leading-snug">{l.style}</div>
              <p className="text-[12.5px] text-muted leading-relaxed">{l.bio}</p>
              <div className="flex items-center gap-2 mt-auto pt-1">
                <button type="button" className="btn btn-primary btn-sm flex-1" onClick={() => launchBotGame(legendToProfile(l), navigate, user.displayName, { coachId: 'review', backTo: '/coaches', backLabel: 'Back to coaches' })}><Swords size={13} /> Play {l.name.split(' ')[0]}</button>
                <span className="text-[11.5px] text-muted">Peak Elo {l.peakElo}</span>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

/* ------------------------------ Coach chat ------------------------------ */

interface ChatMsg { id: number; from: 'coach' | 'user'; text: string; demoLessonId?: string }

function dynamicAnswer(coach: Coach, key: string, db: ReturnType<typeof useDB>, userId: string): string {
  const games = getUserGames(db, userId);
  const summary = summarizeGames(games);
  const ins = reviewInsights(db, userId, games);
  const report = buildImprovementReport(db, userId);
  const pz = puzzleSummary(db, userId);
  const rating = db.ratings[userId]?.puzzle?.rating ?? 1200;
  const focus = report.focus.map((f, i) => `${i + 1}. ${f.title} — ${f.detail}`).join('\n');
  if (key === '__DYNAMIC_IMPROVEMENT__') {
    if (games.length === 0) return 'I do not have any games from you yet, so I will not invent a weakness. Play one game against a bot or the computer, then open its free game review. Once at least one game is reviewed, ask me again and I will build your report from your real moves.';
    return `Here is your improvement report from ${summary.total} recorded game${summary.total === 1 ? '' : 's'} and ${ins.reviewedGames} reviewed game${ins.reviewedGames === 1 ? '' : 's'}.\n\n${report.summary}\n\nYour current focus:\n${focus || 'Keep reviewing games and adding positions to your repertoire.'}${report.strengths.length ? `\n\nWhat is going well:\n${report.strengths.map((s) => `• ${s}`).join('\n')}` : ''}\n\nYou can open the full report on your Dashboard or Statistics page.`;
  }
  if (key === '__DYNAMIC_ACCURACY__') {
    if (ins.reviewedGames === 0) return `You have ${games.length} recorded game${games.length === 1 ? '' : 's'}, but none has a saved review yet, so your accuracy is not measured. Open Game Review for any standard game — it is free and unlimited — and I will give you exact numbers next time.`;
    const acc = ins.avgAccuracy ?? 0;
    const phaseText = (label: string, v: number | null) => `${label}: ${v === null ? 'no moves in that phase yet' : `${v.toFixed(1)}%`}`;
    const accLine = acc >= 85 ? 'That is strong accuracy. The next step is converting small edges more consistently.' : acc >= 75 ? 'That is a solid base. Most players at this level win games by cutting out one or two big errors per game.' : 'There is clear room to grow. Slow down on forcing moves and check every capture and check before you play.';
    return `Across ${ins.reviewedGames} reviewed game${ins.reviewedGames === 1 ? '' : 's'}, your average accuracy is ${acc.toFixed(1)}%.\n\nAverage centipawn loss per move: ${ins.avgCpLoss !== null ? Math.round(ins.avgCpLoss) : '—'} cp. ${accLine}\n\nBy phase:\n• ${phaseText('Opening', ins.openingAccuracy)}\n• ${phaseText('Middlegame', ins.middlegameAccuracy)}\n• ${phaseText('Endgame', ins.endgameAccuracy)}${ins.phaseWeakness ? `\n\nYour weakest phase right now is the ${ins.phaseWeakness}.` : ''}\n\nAccuracy is % of move quality versus the engine’s best line. It is a practice guide, not an official rating.`;
  }
  if (key === '__DYNAMIC_BLUNDERS__') {
    if (ins.reviewedGames === 0) return 'I need at least one reviewed game before I can say why you blunder — I will not guess. Play a game, open Game Review, then ask me again. In the meantime, the habit that prevents most blunders is a three-second check before every move: what does my opponent threaten, and what checks or captures did I miss?';
    const own = games.filter((g) => db.reviews[g.id]);
    const worst = own.map((g) => ({ g, r: db.reviews[g.id] })).sort((a, b) => {
      const ca = a.g.playerColor === 'w' ? a.r.summary.whiteCounts.blunder + a.r.summary.whiteCounts['missed-win'] : a.r.summary.blackCounts.blunder + a.r.summary.blackCounts['missed-win'];
      const cb = b.g.playerColor === 'w' ? b.r.summary.whiteCounts.blunder + b.r.summary.whiteCounts['missed-win'] : b.r.summary.blackCounts.blunder + b.r.summary.blackCounts['missed-win'];
      return cb - ca;
    })[0];
    return `In your reviewed games, ${ins.blunderRate.toFixed(1)}% of your moves are blunders or missed wins. On average you have ${ins.avgMistakes.toFixed(1)} mistake${ins.avgMistakes === 1 ? '' : 's'} and ${ins.avgMissedWins.toFixed(1)} missed win${ins.avgMissedWins === 1 ? '' : 's'} per game that I classified separately.\n\nMost blunders come from one of three causes: rushing when the position changes, missing an opponent’s forcing reply, or playing a move you want to be good without checking it.${ins.phaseWeakness ? ` Your weakest phase by accuracy is the ${ins.phaseWeakness}, so slow down most there.` : ''}${worst ? `\n\nYour most blunder-heavy reviewed game was against ${worst.g.opponentName} on ${formatDate(worst.g.createdAt)}.` : ''}\n\nTraining that helps most: open Mistake Trainer and solve your own saved mistakes until each one is marked solved. Then do 10–15 puzzles a day at your level (${rating}).`;
  }
  if (key === '__DYNAMIC_PLAN__') {
    const weakest = ins.phaseWeakness ?? 'not yet known';
    const focusTitle = report.focus[0]?.title ?? 'Keep a steady routine';
    return `Your weekly plan, built only from what you have actually done (${summary.total} game${summary.total === 1 ? '' : 's'}, ${ins.reviewedGames} reviewed, ${pz.total} puzzle attempt${pz.total === 1 ? '' : 's'}):\n\n• Every day: ${pz.total === 0 ? '5–10 puzzles at your level' : pz.weakestCategory ? `10–15 puzzles, starting with ${pz.weakestCategory.replace(/-/g, ' ')} (your lowest-accuracy theme)` : '10–15 mixed puzzles'}.${pz.total === 0 ? ` Your puzzle rating is ${rating}.` : ''}\n• Two days: play one 10+0 or 15+10 game against a bot near your level and review it immediately — free and unlimited.\n• Two days: open Mistake Trainer and solve previously saved mistakes, then take one lesson in Lessons.\n• One day: study one opening you actually play in Opening Explorer, then rehearse it in Opening Trainer.\n• One day: rest or replay a favourite game in Analysis Board.\n\nPriority this week: ${focusTitle.toLowerCase()}.${ins.reviewedGames > 0 ? ` Your weakest phase is ${weakest}.` : ' Your first task is to review one game so I can identify your weakest phase.'}`;
  }
  return '';
}

function resolveCoachAnswer(coach: Coach, prompt: { q: string; a: string }, db: ReturnType<typeof useDB>, userId: string): string {
  if (!prompt.a.startsWith('__DYNAMIC_')) return prompt.a;
  const key = (prompt.a.match(/__DYNAMIC_[A-Z]+__/) ?? [''])[0];
  return dynamicAnswer(coach, key, db, userId);
}

export function CoachPage() {
  const { coachId } = useParams();
  const { user } = useAuth();
  const db = useDB();
  const navigate = useNavigate();
  const coach: Coach | undefined = coachId ? COACH_BY_ID[coachId] : undefined;
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [demoLessonId, setDemoLessonId] = useState<string | null>(coach?.demoLessonId ?? null);
  const nextIdRef = useRef(1);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const initialisedRef = useRef(false);

  useEffect(() => {
    if (!coach || initialisedRef.current) return;
    initialisedRef.current = true;
    setMessages([{ id: nextIdRef.current++, from: 'coach', text: `Hi, I’m ${coach.name}. Play a full game with me and I will guide every move. If you blunder, take it back and try again — takebacks are unlimited.\n\n“${coachLine(coach.id, 'start', 0)}”` }]);
    setDemoLessonId(coach.demoLessonId);
  }, [coach]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages.length]);

  if (!user) return null;
  if (!coach) {
    return <div className="page"><PageHeader eyebrow="Coaches" title="Coach not found" subtitle="That coach is not part of the wzChess faculty." /><Link to="/coaches" className="btn btn-primary self-start"><ArrowLeft size={15} /> All coaches</Link></div>;
  }
  const Icon = COACH_ICONS[coach.icon] ?? Brain;
  const demoLesson = demoLessonId ? LESSON_BY_ID[demoLessonId] : null;
  const demoStep = demoLesson?.steps[0] ?? null;
  const coachLessons = coach.lessonIds.map((id) => LESSON_BY_ID[id]).filter(Boolean);

  function answerFor(question: string): { text: string; demo?: string } {
    const exact = coach!.chatPrompts.find((p) => p.q.toLowerCase() === question.trim().toLowerCase());
    let match = exact;
    if (!match) {
      const words = question.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3);
      let bestScore = 0;
      for (const p of coach!.chatPrompts) {
        const hay = `${p.q} ${p.a}`.toLowerCase();
        const score = words.reduce((s, w) => s + (hay.includes(w) ? 1 : 0), 0);
        if (score > bestScore) { bestScore = score; match = p; }
      }
      if (bestScore === 0) match = undefined;
    }
    if (match) return { text: resolveCoachAnswer(coach!, match, db, user!.id), demo: match.demoLessonId };
    return {
      text: `I don’t have a prepared answer for that exact question in the local build. I am a rule-based coach, not a cloud language model, so I will not invent an answer.${coach!.usesGameHistory ? '' : ' Try one of the suggested questions below — each one links to a clear explanation and often a board demo.'}${coach!.usesGameHistory ? ' Try one of my suggested questions: they use your real games and review statistics.' : ''}`,
    };
  }

  function ask(question: string) {
    const q = question.trim().slice(0, 500);
    if (!q) return;
    const ans = answerFor(q);
    setMessages((m) => [...m, { id: nextIdRef.current++, from: 'user', text: q }, { id: nextIdRef.current++, from: 'coach', text: ans.text, demoLessonId: ans.demo }]);
    setInput('');
    if (ans.demo) setDemoLessonId(ans.demo);
  }

  return (
    <div className="page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to="/coaches" className="btn btn-secondary btn-sm"><ArrowLeft size={14} /> All coaches</Link>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-4">
        <span className="w-14 h-14 rounded-2xl grid place-items-center text-white flex-none" style={{ background: coach.accent }}><Icon size={26} /></span>
        <div className="min-w-0 flex-1">
          <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-muted">{coach.title} · {coach.difficulty}</div>
          <h1 className="font-display text-[clamp(24px,3vw,32px)] font-semibold leading-tight tracking-tight">{coach.name}</h1>
          <p className="text-[13.5px] text-muted mt-1 max-w-[70ch] leading-relaxed">{coach.tagline}</p>
        </div>
      </div>

      <button type="button" className="btn btn-primary btn-lg sm:self-start" onClick={() => launchBotGame(coachToProfile(coach), navigate, user.displayName, { coachId: coach.id, backTo: `/coaches/${coach.id}`, backLabel: `Back to ${coach.name}` })}>
        <Swords size={17} /> Play a game with {coach.name}
      </button>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_400px] gap-5 items-start">
        <section className="panel overflow-hidden min-w-0">
          <div className="panel-head !py-3.5">
            <div className="panel-title flex items-center gap-2"><MessageSquare size={15} /> Chat with {coach.name}</div>
            {coach.usesGameHistory && <span className="badge badge-brand">Personalised from your data</span>}
          </div>
          <div className="p-4 flex flex-col gap-3 min-h-[320px] max-h-[52vh] overflow-y-auto bg-surface2/35">
            {messages.map((m) => (
              <div key={m.id} className={`chat-bubble ${m.from === 'user' ? 'me' : 'bot'} !max-w-[92%] whitespace-pre-line`}>
                {m.from === 'coach' && <div className="text-[10.5px] font-extrabold uppercase tracking-wider opacity-60 mb-1">{coach.name}</div>}
                {m.text}
                {m.from === 'coach' && m.demoLessonId && LESSON_BY_ID[m.demoLessonId] && (
                  <button type="button" className="btn btn-secondary btn-sm mt-2.5 bg-white/10" onClick={() => setDemoLessonId(m.demoLessonId!)}><Play size={12} /> Show board demo: {LESSON_BY_ID[m.demoLessonId].title}</button>
                )}
              </div>
            ))}
            <div ref={bottomRef} />
          </div>
          <div className="p-4 border-t border-line">
            <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-muted mb-2">Suggested questions</div>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {coach.chatPrompts.map((p) => <button key={p.q} type="button" className="chip !text-[12px] text-left" onClick={() => ask(p.q)}>{p.q}</button>)}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); ask(input); }} className="flex items-center gap-2">
              <input className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder={`Ask ${coach.name} a question…`} maxLength={500} aria-label={`Ask ${coach.name}`} />
              <button type="submit" className="btn btn-primary" disabled={!input.trim()}><Send size={15} /> Send</button>
            </form>
            <p className="hint mt-2">Prefer to learn by playing? Tap “Play a game with {coach.name}” above.</p>
          </div>
        </section>

        <aside className="flex flex-col gap-4 min-w-0">
          {demoStep && demoLesson && (
            <div className="card card-pad">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div><div className="section-title">{demoLesson.title}</div><div className="text-[11.5px] text-muted mt-0.5">{demoStep.title}</div></div>
                <Link to={`/lessons/${demoLesson.id}`} className="btn btn-secondary btn-sm flex-none">Full lesson <ArrowRight size={13} /></Link>
              </div>
              <DemoBoard key={demoStep.id} step={demoStep} />
            </div>
          )}
          <div className="card card-pad">
            <div className="section-title mb-2.5">{coach.name}’s lessons</div>
            <div className="flex flex-col gap-1.5">
              {coachLessons.map((l) => {
                const done = db.coachProgress.some((p) => p.userId === user.id && p.lessonId === l.id && p.completed);
                return <Link key={l.id} to={`/lessons/${l.id}`} className="rounded-xl border border-line bg-surface px-3.5 py-2.5 flex items-center gap-2.5 hover:border-linestrong transition-colors"><span className={`w-6 h-6 rounded-lg grid place-items-center flex-none ${done ? 'bg-brand text-white' : 'bg-surface2 text-muted'}`}>{done ? <Check size={13} /> : <BookOpen size={13} />}</span><span className="min-w-0 flex-1"><span className="block text-[12.5px] font-bold truncate">{l.title}</span><span className="block text-[11px] text-muted">{l.category} · {l.level} · {l.minutes} min</span></span><ChevronRight size={15} className="text-muted flex-none" /></Link>;
              })}
            </div>
          </div>

        </aside>
      </div>
    </div>
  );
}

/* ------------------------------ Endgames ------------------------------ */

function EndgameTrainer({ position }: { position: EndgamePosition }) {
  const { user } = useAuth();
  const db = useDB();
  const prefs = user ? db.preferences[user.id] : null;
  const { engineRef, status: engineStatus, retry, generation } = useStockfish();
  const [fen, setFen] = useState(() => new Chess(position.fen).fen());
  const [status, setStatus] = useState<'playing' | 'solved' | 'failed'>('playing');
  const [history, setHistory] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [message, setMessage] = useState('Your move. White is the side to move in every endgame position.');
  const [thinking, setThinking] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const chessRef = useRef(new Chess(position.fen));
  const runIdRef = useRef(0);
  const completedRef = useRef(false);
  const solvedSavedRef = useRef(false);

  useEffect(() => {
    if (!user) return;
    const done = db.coachProgress.some((p) => p.userId === user.id && p.lessonId === position.id && p.completedSteps.includes('goal'));
    if (done) solvedSavedRef.current = true;
  }, [user?.id, position.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reset when a different position opens. Keyed remount by parent, so this effect only handles unmount.
  useEffect(() => () => { runIdRef.current += 1; }, []);

  if (!user) return null;
  const playerColor = 'w' as const;
  const turn = fen.split(' ')[1] === 'b' ? 'b' : 'w';
  const sideName = playerColor === 'w' ? 'White' : 'Black';
  const goalText = position.goal === 'mate' ? 'Deliver checkmate' : 'Promote a pawn safely';
  const canMove = status === 'playing' && !thinking && turn === playerColor;

  function finish(solved: boolean, text: string) {
    setStatus(solved ? 'solved' : 'failed');
    setMessage(text);
    setThinking(false);
    if (solved && user && !completedRef.current) {
      completedRef.current = true;
      completeCoachStep(user.id, 'endgame', position.id, 'goal', 1);
      solvedSavedRef.current = true;
    }
  }

  function checkPlayerProgress(c: Chess, promotedFromPawn: boolean): boolean {
    if (position.goal === 'mate') {
      if (c.isCheckmate()) { finish(true, `Checkmate! ${position.title} is solved. You converted a tablebase win using the technique.`); return true; }
    } else if (position.goal === 'promote') {
      if (promotedFromPawn) { finish(true, `Promotion achieved! ${position.title} is solved. The pawn reached the last rank and became a piece.`); return true; }
    }
    if (c.isGameOver()) {
      const why = c.isStalemate() ? 'Stalemate — the game is a draw.' : c.isInsufficientMaterial() ? 'Draw by insufficient material.' : c.isThreefoldRepetition() ? 'Draw by repetition.' : c.isDrawByFiftyMoves() ? 'Draw by the fifty-move rule.' : 'The game is over without reaching the goal.';
      finish(false, `${why} Reset and try the technique again.`);
      return true;
    }
    return false;
  }

  async function askEngineFrom(c: Chess) {
    const runId = ++runIdRef.current;
    setThinking(true);
    setMessage('Stockfish is defending…');
    try {
      let engine = engineRef.current;
      for (let i = 0; i < 140 && !engine; i++) { await new Promise((r) => setTimeout(r, 60)); if (runIdRef.current !== runId) return; engine = engineRef.current; }
      if (!engine) throw new Error('The Stockfish engine is not ready. Use “Retry engine” and try again.');
      const level = position.difficulty === 'Beginner' ? { depth: 10, movetime: 350 } : position.difficulty === 'Intermediate' ? { depth: 12, movetime: 500 } : { depth: 14, movetime: 700 };
      const res = await engine.analyze(c.fen(), { depth: level.depth, movetime: level.movetime, multiPV: 1, skill: 20 });
      if (runIdRef.current !== runId) return;
      const reply = res.bestMove;
      if (!reply) {
        if (c.isGameOver()) checkPlayerProgress(c, false);
        else finish(false, 'The engine had no legal move. Reset and try again.');
        setThinking(false);
        return;
      }
      const move = c.move({ from: reply.slice(0, 2), to: reply.slice(2, 4), promotion: reply[4] || undefined });
      if (!move) { setThinking(false); finish(false, 'The engine returned an unexpected move. Reset and try again.'); return; }
      chessRef.current = c;
      setFen(c.fen());
      setLastMove({ from: move.from, to: move.to });
      setHistory((h) => [...h, move.san]);
      setThinking(false);
      if (c.isCheckmate()) { finish(false, `The defender delivered checkmate. That should not happen from a winning position — reset and try again.`); return; }
      if (c.isGameOver()) {
        const why = c.isStalemate() ? 'Stalemate — a draw.' : c.isInsufficientMaterial() ? 'Draw by insufficient material.' : c.isThreefoldRepetition() ? 'Draw by repetition.' : c.isDrawByFiftyMoves() ? 'Draw by the fifty-move rule.' : 'The game ended without your goal.';
        finish(false, `${why} Reset and apply the technique again.`);
        return;
      }
      setMessage(`Stockfish played ${move.san}. Your move — ${goalText.toLowerCase()}.`);
    } catch (e) {
      if (runIdRef.current !== runId) return;
      setThinking(false);
      setMessage(`Engine problem: ${(e as Error).message || 'could not get a reply'}. Press “Ask engine to move” or retry the engine.`);
    }
  }

  function handleMove(from: string, to: string, promotion?: string): boolean {
    if (!canMove) return false;
    const c = new Chess(chessRef.current.fen());
    let m;
    try { m = c.move({ from, to, promotion }); } catch { m = null; }
    if (!m) return false;
    chessRef.current = c;
    const promotedFromPawn = Boolean(m.promotion);
    setFen(c.fen());
    setLastMove({ from: m.from, to: m.to });
    setHistory((h) => [...h, m.san]);
    setShowHint(false);
    if (checkPlayerProgress(c, promotedFromPawn)) return true;
    setMessage(`You played ${m.san}. Stockfish is thinking…`);
    void askEngineFrom(c);
    return true;
  }

  function reset() {
    runIdRef.current += 1;
    const c = new Chess(position.fen);
    chessRef.current = c;
    setFen(c.fen()); setStatus('playing'); setHistory([]); setLastMove(null); setThinking(false); setShowHint(false);
    setMessage('Your move. White is the side to move in every endgame position.');
  }

  async function engineToMove() {
    if (status !== 'playing' || thinking) return;
    const c = new Chess(chessRef.current.fen());
    if (c.turn() !== 'b') return;
    await askEngineFrom(c);
  }

  const completed = status === 'solved' || solvedSavedRef.current;

  return (
    <div className="grid md:grid-cols-[minmax(0,1fr)_290px] gap-4">
      <div>
        <div className="flex flex-wrap items-center gap-2 mb-2.5">
          <span className="badge badge-brand">Goal: {goalText}</span>
          <span className="badge">You play {sideName}</span>
          <span className="badge">{position.category}</span>
          {thinking && <span className="badge badge-gold"><Spinner label="" /> Stockfish thinking…</span>}
        </div>
        <ChessBoard fen={fen} orientation="white" onMove={canMove ? handleMove : undefined} movableColor={canMove ? playerColor : 'none'} lastMove={lastMove} arrows={showHint ? [{ from: 'e1', to: 'e2', color: '#e0a526' }] : []} autoQueen={prefs?.autoQueen ?? false} showCoordinates={prefs?.showCoordinates ?? true} showLegalMoves={prefs?.showLegalMoves ?? true} pieceSet={prefs?.pieceSet ?? 'cburnett'} boardTheme={prefs?.boardTheme ?? 'wz-green'} animate={prefs?.animations ?? true} />
      </div>
      <div className="flex flex-col gap-3 min-w-0">
        <div>
          <div className="label">Technique</div>
          <p className="text-[13px] text-inksoft leading-relaxed">{position.description}</p>
          <p className="text-[12.5px] text-muted leading-relaxed mt-2">{position.technique}</p>
          {position.expectedMoves && <div className="badge mt-2">{position.expectedMoves}</div>}
        </div>
        {engineStatus === 'error' && <Notice tone="warn" icon={<Info size={15} />} action={<button type="button" className="btn btn-secondary btn-sm" onClick={retry}><RefreshCw size={13} /> Retry engine</button>}>The Stockfish engine could not load, so the defender cannot move. You can still set up the position, then retry.</Notice>}
        <div className={`rounded-xl border px-3.5 py-3 text-[13px] leading-relaxed ${status === 'solved' ? 'border-brand/50 bg-brandsoft text-brandink font-semibold' : status === 'failed' ? 'border-danger/40 bg-danger/10 text-ink' : 'border-line bg-surface2 text-inksoft'}`}>
          {status === 'solved' && <div className="font-extrabold flex items-center gap-1.5 mb-1"><Check size={15} /> Endgame solved</div>}
          {status === 'failed' && <div className="font-extrabold flex items-center gap-1.5 mb-1"><X size={15} /> Not this time</div>}
          {message}
        </div>
        {showHint && status === 'playing' && <div className="rounded-xl border border-gold/40 bg-gold/10 px-3.5 py-2.5 text-[12.5px] leading-relaxed"><b>Hint:</b> {position.hint}</div>}
        {history.length > 0 && (
          <div><div className="label">Moves</div><div className="flex flex-wrap gap-1.5 max-h-[92px] overflow-y-auto">{history.map((san, i) => <span key={i} className="badge font-mono !text-[11.5px]">{i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}{san}</span>)}</div></div>
        )}
        <div className="flex flex-wrap gap-1.5 mt-auto pt-1">
          {status === 'playing' && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowHint((s) => !s)}><Lightbulb size={13} /> {showHint ? 'Hide hint' : 'Show hint'}</button>}
          {status === 'playing' && !thinking && turn === 'b' && <button type="button" className="btn btn-primary btn-sm" onClick={() => void engineToMove()}>Ask engine to move</button>}
          {status !== 'playing' && <button type="button" className="btn btn-primary btn-sm" onClick={reset}><RotateCcw size={13} /> Try again</button>}
          {status === 'playing' && history.length > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={reset}><RotateCcw size={13} /> Reset position</button>}
          {status !== 'playing' && <button type="button" className="btn btn-secondary btn-sm" onClick={reset}>Replay from start</button>}
        </div>
        {completed && solvedSavedRef.current && status !== 'solved' && <div className="text-[12px] text-muted flex items-center gap-1.5"><Check size={13} className="text-brand" /> You have solved this endgame before.</div>}
        {status === 'solved' && <div className="hint">Saved as solved in your account. Endgame practice is unrated.</div>}
      </div>
    </div>
  );
}

export function EndgamesPage() {
  const { user } = useAuth();
  const db = useDB();
  const [category, setCategory] = useState<'All' | EndgamePosition['category']>('All');
  const [openId, setOpenId] = useState<string | null>(null);
  if (!user) return null;
  const progress = db.coachProgress.filter((p) => p.userId === user.id && p.coachId === 'endgame');
  const solvedIds = new Set(progress.filter((p) => p.completedSteps.includes('goal')).map((p) => p.lessonId));
  const categories: ('All' | EndgamePosition['category'])[] = ['All', 'Queen endings', 'Rook endings', 'King & pawn', 'Minor-piece endings'];
  const list = ENDGAME_POSITIONS.filter((e) => category === 'All' || e.category === category);
  const current = openId ? ENDGAME_POSITIONS.find((e) => e.id === openId) ?? null : null;

  return (
    <div className="page">
      <PageHeader eyebrow="Endgame Trainer" title="Learn to convert winning endings." subtitle="Eight tablebase-verified winning positions. You play the winning side against real Stockfish. Every position teaches a technique you can use in your own games." />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5">
        <StatCard label="Endgames solved" value={`${solvedIds.size}/${ENDGAME_POSITIONS.length}`} sub="Saved to your account" icon={<Trophy size={17} />} accent="var(--brand)" />
        <StatCard label="Queen endings" value={ENDGAME_POSITIONS.filter((e) => e.category === 'Queen endings').length} sub="Shrink the box, avoid stalemate" icon={<Target size={17} />} accent="var(--gold)" />
        <StatCard label="Rook endings" value={ENDGAME_POSITIONS.filter((e) => e.category === 'Rook endings').length} sub="Cut off the king and close in" icon={<Target size={17} />} accent="var(--info)" />
        <StatCard label="King & pawn" value={ENDGAME_POSITIONS.filter((e) => e.category === 'King & pawn').length} sub="Opposition and promotion races" icon={<Target size={17} />} accent="var(--brand)" />
      </div>

      <Notice tone="info" icon={<Info size={16} />}>All positions are theoretical wins for the side to move (White), checked against the Syzygy tablebase. Your opponent is Stockfish, not a perfect tablebase, so it may give you chances — take them. Endgame practice is unrated.</Notice>

      <div className="flex flex-wrap items-center gap-1.5 mb-4">
        {categories.map((c) => <button key={c} type="button" onClick={() => setCategory(c)} className={`chip ${category === c ? 'chip-active' : ''}`}>{c}</button>)}
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {list.map((e) => {
          const done = solvedIds.has(e.id);
          return (
            <article key={e.id} className="card card-pad flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2"><span className="badge badge-brand">{e.category}</span><span className="badge">{e.difficulty}</span></div>
              <div>
                <h3 className="font-extrabold text-[16px] tracking-tight leading-snug">{e.title}</h3>
                <p className="text-[12.5px] text-muted mt-1.5 leading-relaxed">{e.description}</p>
              </div>
              <div className="rounded-xl bg-surface2 border border-line px-3 py-2 text-[11.5px] text-muted"><b className="text-ink">Goal:</b> {e.goal === 'mate' ? 'Force checkmate' : 'Promote a pawn'} · {e.expectedMoves ?? 'Tablebase: win'}</div>
              <div className="flex items-center justify-between gap-2 mt-auto pt-1">
                <span className="badge"><Check size={11} className={done ? 'text-brand' : 'opacity-30'} /> {done ? 'Solved' : 'Not solved yet'}</span>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpenId(e.id)}><Play size={13} /> {done ? 'Practise again' : 'Start training'}</button>
              </div>
            </article>
          );
        })}
      </div>

      <div className="card card-pad mt-6">
        <div className="section-title mb-2.5">Trainer method</div>
        <div className="grid sm:grid-cols-3 gap-3 text-[12.5px] text-muted">
          <div><b className="text-ink block mb-1">1. Read the goal</b>Every ending has one clear objective: checkmate or promotion. Read the technique note before your first move.</div>
          <div><b className="text-ink block mb-1">2. Play the winning side</b>You always move first as White. After each of your moves, Stockfish defends with real engine moves.</div>
          <div><b className="text-ink block mb-1">3. Fix the mistakes</b>If the game ends without the goal (for example by stalemate), reset and apply the technique again. Each solved ending is saved.</div>
        </div>
      </div>

      <Modal open={Boolean(current)} onClose={() => setOpenId(null)} title={current ? `${current.title} — ${current.category}` : ''} size="lg" footer={<button type="button" className="btn btn-secondary" onClick={() => setOpenId(null)}>Close</button>}>
        {current && <EndgameTrainer key={current.id} position={current} />}
      </Modal>
    </div>
  );
}
