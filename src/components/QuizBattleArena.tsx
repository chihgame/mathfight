import React, { useEffect } from 'react';
import {
  Check,
  Clock,
  Heart,
  ShieldCheck,
  Sparkles,
  Swords,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import {
  type DuelAttackEffect,
  type ProtagonistAbility,
  type TriviaCategory,
} from '../shared/gameData';
import type { HeadToHeadSummary } from '../utils/firebaseMultiplayer';

export interface ArenaProtagonist {
  name: string;
  tagline: string;
  socialHandle?: string;
  avatar: string;
  avatarClass?: string;
  awkwardAvatar?: string;
  awkwardAvatarClass?: string;
  spankImage?: string;
  spankImageClass?: string;
  buttockTarget?: { cx: number; cy: number };
  specialSpankImage?: string;
  specialSpankImageClass?: string;
  specialButtockTarget?: { cx: number; cy: number };
  hp: number;
  maxHp: number;
  shame: number;
  maxShame: number;
  inSpankState: boolean;
  correctCount: number;
  streak: number;
  maxStreak: number;
  answeredIndex: number | null;
  elapsedMs?: number | null;
  lastHpDelta?: number;
  lastShameDelta?: number;
  attackEffect?: DuelAttackEffect;
  lastEnteredSpank?: boolean;
  lastRecoveredSpank?: boolean;
  lastShieldBlocked?: boolean;
  lastHealedHp?: number;
  ability: ProtagonistAbility;
  activeSkillUsed: boolean;
  shieldUsed: boolean;
  healUsed: boolean;
}

export interface ArenaTeacher {
  name: string;
  title: string;
  city: string;
  stageNumber: number;
  avatar: string;
  avatarClass?: string;
  comment: string;
}

export interface ArenaOpponent {
  name: string;
  tagline: string;
  roleLabel?: string; // e.g., '關主 AI' | '連線對手'
  socialHandle?: string;
  avatar: string;
  avatarClass?: string;
  awkwardAvatar?: string;
  awkwardAvatarClass?: string;
  spankImage?: string;
  spankImageClass?: string;
  buttockTarget?: { cx: number; cy: number };
  specialSpankImage?: string;
  specialSpankImageClass?: string;
  specialButtockTarget?: { cx: number; cy: number };
  hp: number;
  maxHp: number;
  shame: number;
  maxShame: number;
  inSpankState: boolean;
  correctCount: number;
  streak: number;
  remainingMs: number;
  questionDurationMs: number;
  answered: boolean;
  timedOut: boolean;
  answeredIndex?: number | null;
  elapsedMs?: number | null;
  lastHpDelta?: number;
  lastShameDelta?: number;
  attackEffect?: DuelAttackEffect;
  lastEnteredSpank?: boolean;
  lastRecoveredSpank?: boolean;
  lastShieldBlocked?: boolean;
  lastOutcomeTag?: string;
  abilityName: string;
  activeSkillUsed: boolean;
  comment?: string;
}

interface QuizBattleArenaProps {
  phase: 'COUNTDOWN' | 'QUESTION' | 'REVEAL';
  questionIndex: number;
  remainingMs: number;
  questionDurationMs: number;
  question: {
    category: TriviaCategory;
    question: string;
    options: [string, string, string, string];
    isTrapWarning?: boolean;
    isGiveaway?: boolean;
  } | null;
  eliminatedIndices: number[];
  revealData: {
    correctIndex: number;
    explanation: string;
    isCorrect: boolean;
    wasTimeout: boolean;
    shieldBlocked: boolean;
    healedHp?: boolean;
    roundHeadline?: string;
    playerSummary?: string;
    opponentSummary?: string;
  } | null;
  protagonist: ArenaProtagonist;
  teacher: ArenaTeacher;
  opponent: ArenaOpponent;
  isMultiplayer?: boolean;
  roomCode?: string;
  headToHead?: HeadToHeadSummary | null;
  onSelectAnswer: (index: number) => void;
  onTriggerActiveAbility: () => void;
  onAdvanceReveal?: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function hasHitEffect(effect?: DuelAttackEffect): boolean {
  return (
    effect === 'HIT_SMALL' ||
    effect === 'HIT_NORMAL' ||
    effect === 'HIT_BIG' ||
    effect === 'FIRE_SMALL' ||
    effect === 'FIRE_NORMAL' ||
    effect === 'FIRE_BIG' ||
    effect === 'SPANK_HEAVY_FIRE'
  );
}

function hasSpankEffect(effect?: DuelAttackEffect): boolean {
  return (
    effect === 'SPANK_ENTER' ||
    effect === 'SPANK_HIT' ||
    effect === 'DUAL_ENTER_AND_SPANK' ||
    effect === 'DUAL_ENTER_AND_FIRE'
  );
}

interface DualPortraitOverlayProps {
  phase: 'COUNTDOWN' | 'QUESTION' | 'REVEAL';
  effect?: DuelAttackEffect;
  inSpankState: boolean;
  buttockTarget?: { cx: number; cy: number };
  hpDelta?: number;
  shameDelta?: number;
  enteredSpank?: boolean;
  recoveredSpank?: boolean;
  shieldBlocked?: boolean;
  healedHp?: number;
  effectKey: string;
}

const HitSlashOverlay: React.FC<{ intensity: 'small' | 'normal' | 'big' }> = ({ intensity }) => {
  const strokeColor = intensity === 'big' ? '#F43F5E' : intensity === 'normal' ? '#38BDF8' : '#E2E8F0';
  const accentColor = intensity === 'big' ? '#FDE047' : '#BAE6FD';
  const ringRadius = intensity === 'big' ? 38 : intensity === 'normal' ? 32 : 26;
  const labelText = intensity === 'big' ? '重擊!' : intensity === 'normal' ? '命中!' : '防禦';

  return (
    <div
      className={`animate-duel-hit pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl ${
        intensity === 'big' ? 'bg-rose-500/20' : 'bg-sky-400/15'
      }`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 100" className="h-full w-full drop-shadow-[0_0_8px_rgba(56,189,248,0.65)]">
        <circle
          cx="50"
          cy="50"
          r={ringRadius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={intensity === 'big' ? 5 : 3.5}
          strokeDasharray="10 6"
          opacity="0.9"
        />
        <line
          x1="18"
          y1="82"
          x2="82"
          y2="18"
          stroke={accentColor}
          strokeWidth={intensity === 'big' ? 5.5 : 4}
          strokeLinecap="round"
        />
        {intensity === 'big' && (
          <line
            x1="24"
            y1="22"
            x2="78"
            y2="76"
            stroke="#FFFFFF"
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.9"
          />
        )}
        <rect x="25" y="38" width="50" height="24" rx="6" fill="#0F172A" fillOpacity="0.82" stroke={strokeColor} strokeWidth="2" />
        <text
          x="50"
          y="55"
          textAnchor="middle"
          fill="#F8FAFC"
          fontSize="14"
          fontWeight="900"
        >
          {labelText}
        </text>
      </svg>
    </div>
  );
};

const SpankSlapOverlay: React.FC<{
  targetCx?: number;
  targetCy?: number;
  label?: string;
}> = ({ targetCx = 150, targetCy = 235, label = '啪！' }) => {
  const cx = Math.max(55, Math.min(245, targetCx));
  const cy = Math.max(70, Math.min(330, targetCy));
  return (
    <div
      className="animate-duel-spank pointer-events-none absolute inset-0 overflow-hidden rounded-xl bg-pink-600/20"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 300 400"
        className="h-full w-full drop-shadow-[0_0_12px_rgba(244,63,94,0.85)]"
        preserveAspectRatio="xMidYMid slice"
      >
        {/* Blush glow right on the buttock target */}
        <ellipse cx={cx} cy={cy} rx="58" ry="44" fill="#F43F5E" opacity="0.45" />
        <ellipse cx={cx} cy={cy} rx="34" ry="26" fill="#FB7185" opacity="0.55" />

        {/* Comic starburst behind the palm */}
        <g transform={`translate(${cx}, ${cy})`}>
          <circle
            cx="0"
            cy="0"
            r="46"
            fill="none"
            stroke="#FACC15"
            strokeWidth="6"
            strokeDasharray="10 6"
          />
          <polygon
            points="0,-58 14,-28 46,-38 26,-10 56,10 22,16 24,48 -2,26 -30,38 -20,6 -48,-12 -16,-24"
            fill="#FACC15"
            stroke="#DC2626"
            strokeWidth="4"
          />
        </g>

        {/* Comic hand palm landing directly over the buttock target */}
        <g transform={`translate(${cx - 56}, ${cy - 287}) rotate(10 24 290) scale(1.04)`}>
          <rect
            x="-24"
            y="278"
            width="52"
            height="18"
            rx="9"
            fill="#FCD34D"
            stroke="#0F172A"
            strokeWidth="2.8"
          />
          <ellipse cx="38" cy="287" rx="16" ry="15" fill="#FDE68A" stroke="#0F172A" strokeWidth="2.8" />
          <rect x="46" y="270" width="22" height="6.5" rx="3.2" fill="#FDE68A" stroke="#0F172A" strokeWidth="2" />
          <rect x="50" y="278" width="24" height="6.5" rx="3.2" fill="#FDE68A" stroke="#0F172A" strokeWidth="2" />
          <rect x="50" y="286" width="23" height="6.5" rx="3.2" fill="#FDE68A" stroke="#0F172A" strokeWidth="2" />
          <rect x="45" y="294" width="19" height="6" rx="3" fill="#FDE68A" stroke="#0F172A" strokeWidth="2" />
          <rect
            x="30"
            y="264"
            width="6.5"
            height="15"
            rx="3.2"
            transform="rotate(-28 30 264)"
            fill="#FDE68A"
            stroke="#0F172A"
            strokeWidth="2"
          />
        </g>

        <text
          x={cx}
          y={Math.max(46, cy - 58)}
          textAnchor="middle"
          fill="#FEF08A"
          stroke="#9F1239"
          strokeWidth="5"
          paintOrder="stroke"
          fontSize="38"
          fontWeight="900"
        >
          {label}
        </text>
      </svg>
    </div>
  );
};

const DualPortraitOverlay: React.FC<DualPortraitOverlayProps> = ({
  phase,
  effect,
  inSpankState,
  buttockTarget,
  hpDelta = 0,
  shameDelta = 0,
  enteredSpank = false,
  recoveredSpank = false,
  shieldBlocked = false,
  healedHp = 0,
  effectKey,
}) => {
  const showRevealFx = phase === 'REVEAL';
  const showSpank = showRevealFx && (hasSpankEffect(effect) || (inSpankState && shameDelta < 0));
  const showHit = showRevealFx && !showSpank && hasHitEffect(effect);
  const hitIntensity: 'small' | 'normal' | 'big' =
    effect === 'HIT_BIG' || effect === 'FIRE_BIG' || effect === 'SPANK_HEAVY_FIRE'
      ? 'big'
      : effect === 'HIT_SMALL' || effect === 'FIRE_SMALL'
        ? 'small'
        : 'normal';

  return (
    <>
      {showHit && <HitSlashOverlay key={`hit-${effectKey}`} intensity={hitIntensity} />}
      {showSpank && (
        <SpankSlapOverlay
          key={`spank-${effectKey}`}
          targetCx={buttockTarget?.cx ?? 150}
          targetCy={buttockTarget?.cy ?? 235}
          label={effect === 'SPANK_ENTER' ? '進入!' : '啪！'}
        />
      )}

      {inSpankState && (
        <span className="absolute inset-x-0 bottom-0 bg-fuchsia-950/92 px-1 py-0.5 text-center text-[10px] font-black tracking-tight text-fuchsia-200 border-t border-fuchsia-400/70">
          打屁股狀態
        </span>
      )}

      {showRevealFx && (hpDelta < 0 || shameDelta < 0 || enteredSpank || recoveredSpank || shieldBlocked || healedHp > 0) && (
        <div className="pointer-events-none absolute -top-2 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-0.5 whitespace-nowrap">
          {hpDelta < 0 && (
            <span className="rounded-md border border-orange-300/80 bg-red-600/95 px-1.5 py-0.5 font-mono-num text-[10px] font-black text-white shadow">
              {hpDelta} HP
            </span>
          )}
          {shameDelta < 0 && (
            <span className="rounded-md border border-pink-200/80 bg-fuchsia-600/95 px-1.5 py-0.5 font-mono-num text-[10px] font-black text-white shadow">
              {shameDelta} 羞恥
            </span>
          )}
          {shieldBlocked && (
            <span className="rounded-md border border-emerald-200/80 bg-emerald-600/95 px-1.5 py-0.5 text-[10px] font-black text-white shadow">
              護盾抵銷
            </span>
          )}
          {healedHp > 0 && (
            <span className="rounded-md border border-amber-200/80 bg-amber-500/95 px-1.5 py-0.5 font-mono-num text-[10px] font-black text-slate-950 shadow">
              +{healedHp} HP
            </span>
          )}
          {enteredSpank && (
            <span className="rounded-md border border-fuchsia-200/80 bg-pink-600/95 px-1.5 py-0.5 text-[10px] font-black text-white shadow">
              進入打屁股
            </span>
          )}
          {recoveredSpank && (
            <span className="rounded-md border border-sky-200/80 bg-sky-500/95 px-1.5 py-0.5 text-[10px] font-black text-slate-950 shadow">
              回復一般
            </span>
          )}
        </div>
      )}
    </>
  );
};

interface StatBarProps {
  label: string;
  value: number;
  maxValue: number;
  kind: 'HP' | 'SHAME';
  align?: 'left' | 'right';
}

const StatBar: React.FC<StatBarProps> = ({ label, value, maxValue, kind, align = 'left' }) => {
  const safeMax = Math.max(1, maxValue);
  const clamped = Math.max(0, Math.min(safeMax, Math.round(value)));
  const pct = Math.round((clamped / safeMax) * 100);
  const isDanger = pct <= 30;

  const fillCls =
    kind === 'HP'
      ? isDanger
        ? 'bg-gradient-to-r from-rose-600 to-red-400'
        : pct <= 60
          ? 'bg-gradient-to-r from-amber-500 to-yellow-300'
          : 'bg-gradient-to-r from-emerald-500 to-teal-300'
      : isDanger
        ? 'bg-gradient-to-r from-fuchsia-700 to-rose-400'
        : 'bg-gradient-to-r from-fuchsia-500 to-pink-300';

  const textCls =
    kind === 'HP'
      ? isDanger
        ? 'text-rose-300'
        : 'text-emerald-300'
      : 'text-fuchsia-300';

  return (
    <div className="space-y-0.5">
      <div
        className={`flex items-center justify-between gap-2 text-[11px] font-black ${
          align === 'right' ? 'flex-row-reverse' : ''
        }`}
      >
        <span className={`inline-flex items-center gap-1 ${textCls}`}>
          {kind === 'HP' ? (
            <Heart className="h-3 w-3 fill-current" />
          ) : (
            <Sparkles className="h-3 w-3" />
          )}
          <span>{label}</span>
        </span>
        <span className={`font-mono-num ${isDanger ? 'text-rose-200' : 'text-slate-100'}`}>
          {clamped}/{safeMax}
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full border border-slate-700/80 bg-slate-950/85">
        <div
          className={`h-full rounded-full transition-all duration-300 ${fillCls} ${
            align === 'right' ? 'ml-auto' : ''
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

export const QuizBattleArena: React.FC<QuizBattleArenaProps> = ({
  phase,
  questionIndex,
  remainingMs,
  questionDurationMs,
  question,
  eliminatedIndices,
  revealData,
  protagonist,
  teacher,
  opponent,
  isMultiplayer = false,
  roomCode,
  headToHead = null,
  onSelectAnswer,
  onTriggerActiveAbility,
  onAdvanceReveal,
}) => {
  const maxSec = Math.max(1, Math.round(questionDurationMs / 1000));
  const secondsLeft = Math.max(0, Math.min(maxSec, Math.ceil(remainingMs / 1000)));
  const timerProgress = Math.max(0, Math.min(1, remainingMs / Math.max(1000, questionDurationMs)));
  const circumference = 2 * Math.PI * 30;
  const dashOffset = circumference * (1 - timerProgress);
  const isSpecialQuestion = Boolean(question?.isTrapWarning);

  useEffect(() => {
    if (phase !== 'QUESTION' || protagonist.answeredIndex !== null) return;
    const handleKey = (e: KeyboardEvent) => {
      const key = e.key.toUpperCase();
      const tryPick = (idx: number) => {
        if (!eliminatedIndices.includes(idx)) {
          onSelectAnswer(idx);
        }
      };
      if (key === '1' || key === 'A') tryPick(0);
      if (key === '2' || key === 'B') tryPick(1);
      if (key === '3' || key === 'C') tryPick(2);
      if (key === '4' || key === 'D') tryPick(3);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [phase, protagonist.answeredIndex, eliminatedIndices, onSelectAnswer]);

  const canUseActiveSkill =
    phase === 'QUESTION' &&
    protagonist.ability.isActiveSkill &&
    !protagonist.activeSkillUsed &&
    protagonist.answeredIndex === null;

  const activeButtonLabel = protagonist.activeSkillUsed
    ? '本場已使用'
    : protagonist.ability.kind === 'ELIMINATE_TWO'
      ? '刪去2錯項'
      : protagonist.ability.kind === 'TIME_BOOST'
        ? '凍結 +3 秒'
        : '排1錯 +2 秒';

  const oppSecondsLeft = Math.max(
    0,
    Math.min(
      Math.max(1, Math.round(opponent.questionDurationMs / 1000)),
      Math.ceil(opponent.remainingMs / 1000),
    ),
  );

  const oppPickedIndex =
    phase === 'REVEAL' &&
    typeof opponent.answeredIndex === 'number' &&
    opponent.answeredIndex >= 0 &&
    opponent.answeredIndex <= 3
      ? opponent.answeredIndex
      : null;
  const oppIsCorrectInReveal =
    phase === 'REVEAL' && Boolean(revealData) && oppPickedIndex === revealData?.correctIndex;

  const protagHpRatio = protagonist.hp / Math.max(1, protagonist.maxHp);
  const protagShameRatio = protagonist.shame / Math.max(1, protagonist.maxShame);
  const protagLowVital = protagHpRatio <= 0.35 || protagShameRatio <= 0.35;
  const protagUrgent =
    phase === 'QUESTION' && protagonist.answeredIndex === null && secondsLeft <= 3;

  const oppHpRatio = opponent.hp / Math.max(1, opponent.maxHp);
  const oppShameRatio = opponent.shame / Math.max(1, opponent.maxShame);
  const oppLowVital = oppHpRatio <= 0.35 || oppShameRatio <= 0.35;
  const oppUrgent =
    isMultiplayer && phase === 'QUESTION' && !opponent.answered && oppSecondsLeft <= 3;

  // Preload alternate expression & spank frames so state swaps never flicker
  useEffect(() => {
    const urls = [
      protagonist.awkwardAvatar,
      protagonist.spankImage,
      protagonist.specialSpankImage,
      opponent.awkwardAvatar,
      opponent.spankImage,
      opponent.specialSpankImage,
    ].filter((u): u is string => Boolean(u));
    for (const u of urls) {
      const img = new Image();
      img.src = u;
    }
  }, [
    protagonist.awkwardAvatar,
    protagonist.spankImage,
    protagonist.specialSpankImage,
    opponent.awkwardAvatar,
    opponent.spankImage,
    opponent.specialSpankImage,
  ]);

  const protagGotSpanked =
    phase === 'REVEAL' &&
    (hasSpankEffect(protagonist.attackEffect) ||
      Boolean(protagonist.lastEnteredSpank) ||
      (protagonist.inSpankState && (protagonist.lastShameDelta ?? 0) < 0));
  const protagGotHit =
    phase === 'REVEAL' &&
    !protagGotSpanked &&
    (hasHitEffect(protagonist.attackEffect) || (protagonist.lastHpDelta ?? 0) < 0);
  const protagWonRound =
    phase === 'REVEAL' &&
    !protagGotSpanked &&
    !protagGotHit &&
    !protagonist.lastShieldBlocked &&
    (hasHitEffect(opponent.attackEffect) ||
      hasSpankEffect(opponent.attackEffect) ||
      (opponent.lastHpDelta ?? 0) < 0 ||
      (opponent.lastShameDelta ?? 0) < 0 ||
      Boolean(opponent.lastEnteredSpank));

  const oppGotSpanked =
    phase === 'REVEAL' &&
    (hasSpankEffect(opponent.attackEffect) ||
      Boolean(opponent.lastEnteredSpank) ||
      (opponent.inSpankState && (opponent.lastShameDelta ?? 0) < 0));
  const oppGotHit =
    phase === 'REVEAL' &&
    !oppGotSpanked &&
    (hasHitEffect(opponent.attackEffect) || (opponent.lastHpDelta ?? 0) < 0);
  const oppWonRound =
    phase === 'REVEAL' &&
    !oppGotSpanked &&
    !oppGotHit &&
    !opponent.lastShieldBlocked &&
    (hasHitEffect(protagonist.attackEffect) ||
      hasSpankEffect(protagonist.attackEffect) ||
      (protagonist.lastHpDelta ?? 0) < 0 ||
      (protagonist.lastShameDelta ?? 0) < 0 ||
      Boolean(protagonist.lastEnteredSpank));

  // Smart expression switching: Ultimate spank (shame < 30) > Spank rear > Awkward reaction > Default portrait
  const useProtagSpecialSpankImg =
    Boolean(protagonist.specialSpankImage) && protagonist.shame < 30;
  const useProtagSpankImg =
    !useProtagSpecialSpankImg &&
    Boolean(protagonist.spankImage) &&
    (protagonist.inSpankState || protagGotSpanked);
  const useProtagAwkwardImg =
    !useProtagSpecialSpankImg &&
    !useProtagSpankImg &&
    Boolean(protagonist.awkwardAvatar) &&
    (protagGotHit ||
      (phase === 'REVEAL' && Boolean(revealData) && !revealData?.isCorrect) ||
      protagLowVital ||
      protagUrgent);
  const protagImgSrc = useProtagSpecialSpankImg
    ? protagonist.specialSpankImage!
    : useProtagSpankImg
      ? protagonist.spankImage!
      : useProtagAwkwardImg
        ? protagonist.awkwardAvatar!
        : protagonist.avatar;
  const protagImgClass = useProtagSpecialSpankImg
    ? protagonist.specialSpankImageClass || 'object-center'
    : useProtagSpankImg
      ? protagonist.spankImageClass || 'object-center'
      : useProtagAwkwardImg
        ? protagonist.awkwardAvatarClass || 'object-top'
        : protagonist.avatarClass || 'object-top';
  const protagButtockTarget = useProtagSpecialSpankImg
    ? protagonist.specialButtockTarget ?? protagonist.buttockTarget
    : protagonist.buttockTarget;

  const useOppSpecialSpankImg =
    Boolean(opponent.specialSpankImage) && opponent.shame < 30;
  const useOppSpankImg =
    !useOppSpecialSpankImg &&
    Boolean(opponent.spankImage) &&
    (opponent.inSpankState || oppGotSpanked);
  const useOppAwkwardImg =
    !useOppSpecialSpankImg &&
    !useOppSpankImg &&
    Boolean(opponent.awkwardAvatar) &&
    (oppGotHit ||
      (phase === 'REVEAL' && Boolean(revealData) && !oppIsCorrectInReveal) ||
      oppLowVital ||
      oppUrgent);
  const oppImgSrc = useOppSpecialSpankImg
    ? opponent.specialSpankImage!
    : useOppSpankImg
      ? opponent.spankImage!
      : useOppAwkwardImg
        ? opponent.awkwardAvatar!
        : opponent.avatar;
  const oppImgClass = useOppSpecialSpankImg
    ? opponent.specialSpankImageClass || 'object-center'
    : useOppSpankImg
      ? opponent.spankImageClass || 'object-top'
      : useOppAwkwardImg
        ? opponent.awkwardAvatarClass || 'object-top'
        : opponent.avatarClass || 'object-top';
  const oppButtockTarget = useOppSpecialSpankImg
    ? opponent.specialButtockTarget ?? opponent.buttockTarget
    : opponent.buttockTarget;

  // Living character animation state class
  const protagAnimClass =
    phase === 'REVEAL'
      ? protagGotSpanked
        ? 'animate-char-spank-bounce'
        : protagGotHit
          ? 'animate-char-recoil-left'
          : protagonist.lastRecoveredSpank
            ? 'animate-char-recover-hop'
            : protagWonRound
              ? 'animate-char-attack-left'
              : 'animate-char-breathe-left'
      : protagUrgent || protagLowVital || protagonist.inSpankState
        ? 'animate-char-nervous'
        : protagonist.answeredIndex !== null
          ? 'animate-char-ready-bob'
          : 'animate-char-breathe-left';

  const oppAnimClass =
    phase === 'REVEAL'
      ? oppGotSpanked
        ? 'animate-char-spank-bounce'
        : oppGotHit
          ? 'animate-char-recoil-right'
          : opponent.lastRecoveredSpank
            ? 'animate-char-recover-hop'
            : oppWonRound
              ? 'animate-char-attack-right'
              : 'animate-char-breathe-right'
      : oppUrgent || oppLowVital || opponent.inSpankState
        ? 'animate-char-nervous'
        : opponent.answered
          ? 'animate-char-ready-bob'
          : 'animate-char-breathe-right';

  const protagAuraClass = protagonist.inSpankState
    ? 'animate-spank-aura'
    : protagonist.streak >= 2
      ? 'animate-streak-aura'
      : '';
  const oppAuraClass = opponent.inSpankState
    ? 'animate-spank-aura'
    : opponent.streak >= 2
      ? 'animate-streak-aura'
      : '';

  const effectKey = `${questionIndex}_${phase}`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-4 sm:py-5">
      {/* Top Info Strip */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-2">
          {isMultiplayer ? (
            <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
              <Swords className="h-3.5 w-3.5" />
              <span>1v1 連線對決 · 房號 #{roomCode}</span>
            </span>
          ) : (
            <span className="font-bold text-amber-300">
              第 {teacher.stageNumber} 關 · {teacher.city}
            </span>
          )}
          <span aria-hidden="true">·</span>
          <span className="font-mono-num">
            時限 {Math.round(questionDurationMs / 1000)} 秒
          </span>
        </div>
        <div className="font-mono-num text-[11px] font-bold text-slate-300">
          第 {questionIndex + 1} 題
        </div>
      </div>

      {/* Dual Character Portraits & HP/Shame Bars at Top */}
      <div className="grid grid-cols-1 items-stretch gap-3.5 lg:grid-cols-[1fr_auto_1fr]">
        {/* Left: Player Card */}
        <div
          className={`flex flex-col items-center gap-3 rounded-2xl border p-3.5 shadow-lg transition-colors sm:flex-row sm:items-center sm:gap-4 sm:p-4 ${
            protagonist.inSpankState
              ? 'border-pink-400/90 bg-gradient-to-br from-pink-950/60 via-[#162038] to-[#162038]'
              : 'border-slate-700/80 bg-[#162038]'
          }`}
        >
          <div className="relative shrink-0">
            <div
              key={`p-anim-${effectKey}`}
              className={`relative h-52 w-[156px] overflow-hidden rounded-xl ring-2 transition-shadow sm:h-60 sm:w-[180px] lg:h-64 lg:w-48 ${
                protagonist.inSpankState ? 'ring-pink-400' : 'ring-amber-400'
              } ${protagAuraClass} ${protagAnimClass}`}
            >
              <img
                src={protagImgSrc}
                alt={protagonist.name}
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover transition-all duration-200 ${protagImgClass} ${
                  protagGotHit || protagGotSpanked
                    ? 'brightness-90 saturate-125'
                    : protagWonRound
                      ? 'brightness-110 contrast-105'
                      : ''
                }`}
              />
              {/* Subtle blush vignette when in spank state or taking shame hit */}
              {(protagonist.inSpankState || protagGotSpanked || useProtagSpecialSpankImg) && (
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-pink-500/25 via-transparent to-rose-400/15"
                  aria-hidden="true"
                />
              )}
              {/* Shield ripple effect on block */}
              {phase === 'REVEAL' && protagonist.lastShieldBlocked && (
                <div
                  className="animate-shield-ripple pointer-events-none absolute inset-0 rounded-xl border-4 border-emerald-300 bg-emerald-400/20"
                  aria-hidden="true"
                />
              )}
              {/* Heal glow on streak recovery */}
              {phase === 'REVEAL' && (protagonist.lastHealedHp ?? 0) > 0 && (
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-amber-400/30 via-transparent to-transparent"
                  aria-hidden="true"
                />
              )}
              {/* Animated sweat drop when low HP/shame or urgent timer */}
              {(protagUrgent || protagLowVital || useProtagAwkwardImg) && !useProtagSpankImg && !useProtagSpecialSpankImg && (
                <svg
                  viewBox="0 0 24 24"
                  className="animate-sweat-drop pointer-events-none absolute top-2 right-2 h-6 w-6 drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)]"
                  aria-hidden="true"
                >
                  <path
                    d="M12 2C12 2 5.5 10.2 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10.2 12 2 12 2Z"
                    fill="#7DD3FC"
                    stroke="#0F172A"
                    strokeWidth="1.8"
                  />
                  <ellipse cx="9.8" cy="14" rx="1.4" ry="2.4" fill="#E0F2FE" opacity="0.85" />
                </svg>
              )}
              {/* Attack flash glow when winning the round */}
              {protagWonRound && (
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-amber-300/15 to-amber-300/35"
                  aria-hidden="true"
                />
              )}
            </div>
            <DualPortraitOverlay
              phase={phase}
              effect={protagonist.attackEffect}
              inSpankState={protagonist.inSpankState}
              buttockTarget={protagButtockTarget}
              hpDelta={protagonist.lastHpDelta}
              shameDelta={protagonist.lastShameDelta}
              enteredSpank={protagonist.lastEnteredSpank}
              recoveredSpank={protagonist.lastRecoveredSpank}
              shieldBlocked={protagonist.lastShieldBlocked}
              healedHp={protagonist.lastHealedHp}
              effectKey={`p-${effectKey}`}
            />
          </div>

          <div className="w-full min-w-0 flex-1 space-y-2.5">
            <div>
              <div className="flex flex-wrap items-baseline gap-1.5">
                <span className="truncate text-sm font-black text-white sm:text-base">
                  {protagonist.name}
                </span>
                <span className="text-[10px] font-bold text-amber-300">你</span>
                {protagonist.streak >= 2 && (
                  <span className="inline-flex items-center gap-0.5 font-mono-num text-[11px] font-bold text-amber-300">
                    <Zap className="h-3 w-3" />
                    {protagonist.streak}連對
                  </span>
                )}
              </div>
              {protagonist.socialHandle && (
                <div className="truncate text-[10px] font-medium text-amber-200/80">
                  {protagonist.socialHandle}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <StatBar
                label="HP"
                value={protagonist.hp}
                maxValue={protagonist.maxHp}
                kind="HP"
              />
              <StatBar
                label="羞恥"
                value={protagonist.shame}
                maxValue={protagonist.maxShame}
                kind="SHAME"
              />
            </div>

            {/* Ability Strip */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-slate-700/70 bg-[#0E1629] px-2.5 py-1.5 text-[11px]">
              <span className="truncate font-bold text-sky-300">{protagonist.ability.name}</span>
              {protagonist.ability.isActiveSkill ? (
                <button
                  type="button"
                  disabled={!canUseActiveSkill}
                  onClick={onTriggerActiveAbility}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-black transition-colors ${
                    canUseActiveSkill
                      ? 'bg-sky-400 text-slate-950 hover:bg-sky-300'
                      : 'cursor-not-allowed bg-slate-800 text-slate-500'
                  }`}
                >
                  <Wand2 className="h-3 w-3" />
                  <span>{activeButtonLabel}</span>
                </button>
              ) : (
                <span
                  className={`inline-flex shrink-0 items-center gap-1 font-bold ${
                    protagonist.ability.kind === 'HEART_SHIELD'
                      ? protagonist.shieldUsed
                        ? 'text-slate-500'
                        : 'text-emerald-400'
                      : protagonist.ability.kind === 'STREAK_HEAL'
                        ? protagonist.healUsed
                          ? 'text-slate-500'
                          : 'text-amber-300'
                        : 'text-sky-300'
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  {protagonist.ability.kind === 'HEART_SHIELD'
                    ? protagonist.shieldUsed
                      ? '護盾已用'
                      : '護盾待命'
                    : protagonist.ability.kind === 'STREAK_HEAL'
                      ? protagonist.healUsed
                        ? '已補 HP'
                        : `${protagonist.streak}/4連補血`
                      : '時間裕度'}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Center: Countdown Ring & VS */}
        <div className="flex shrink-0 flex-row items-center justify-center gap-3 lg:flex-col lg:gap-1 lg:px-1">
          <div className="text-xs font-black tracking-widest text-amber-400">VS</div>
          <div className="relative flex h-20 w-20 items-center justify-center">
            <svg className="h-20 w-20 -rotate-90" viewBox="0 0 72 72">
              <circle cx="36" cy="36" r="30" fill="#0F172A" stroke="#1E293B" strokeWidth="5" />
              <circle
                cx="36"
                cy="36"
                r="30"
                fill="none"
                stroke={secondsLeft <= 3 && phase === 'QUESTION' ? '#EF4444' : '#F59E0B'}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={phase === 'COUNTDOWN' ? 0 : dashOffset}
                className="transition-[stroke-dashoffset] duration-100"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className={`font-mono-num text-2xl font-black leading-none ${
                  secondsLeft <= 3 && phase === 'QUESTION' ? 'text-rose-400' : 'text-white'
                }`}
              >
                {phase === 'COUNTDOWN' ? '準備' : secondsLeft}
              </span>
              <span className="mt-0.5 font-mono-num text-[10px] font-bold text-slate-400">
                Q{questionIndex + 1}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Opponent / Boss Card */}
        <div
          className={`flex flex-col items-center gap-3 rounded-2xl border p-3.5 text-center shadow-lg transition-colors sm:flex-row-reverse sm:items-center sm:gap-4 sm:p-4 sm:text-right ${
            opponent.inSpankState
              ? 'border-pink-400/90 bg-gradient-to-bl from-pink-950/60 via-[#162038] to-[#162038]'
              : 'border-slate-700/80 bg-[#162038]'
          }`}
        >
          <div className="relative shrink-0">
            <div
              key={`o-anim-${effectKey}`}
              className={`relative h-52 w-[156px] overflow-hidden rounded-xl ring-2 transition-shadow sm:h-60 sm:w-[180px] lg:h-64 lg:w-48 ${
                opponent.inSpankState ? 'ring-pink-400' : 'ring-sky-400'
              } ${oppAuraClass} ${oppAnimClass}`}
            >
              <img
                src={oppImgSrc}
                alt={opponent.name}
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover transition-all duration-200 ${oppImgClass} ${
                  oppGotHit || oppGotSpanked
                    ? 'brightness-90 saturate-125'
                    : oppWonRound
                      ? 'brightness-110 contrast-105'
                      : ''
                }`}
              />
              {(opponent.inSpankState || oppGotSpanked || useOppSpecialSpankImg) && (
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-pink-500/25 via-transparent to-rose-400/15"
                  aria-hidden="true"
                />
              )}
              {phase === 'REVEAL' && opponent.lastShieldBlocked && (
                <div
                  className="animate-shield-ripple pointer-events-none absolute inset-0 rounded-xl border-4 border-emerald-300 bg-emerald-400/20"
                  aria-hidden="true"
                />
              )}
              {(oppUrgent || oppLowVital || useOppAwkwardImg) && !useOppSpankImg && !useOppSpecialSpankImg && (
                <svg
                  viewBox="0 0 24 24"
                  className="animate-sweat-drop pointer-events-none absolute top-2 left-2 h-6 w-6 drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)]"
                  aria-hidden="true"
                >
                  <path
                    d="M12 2C12 2 5.5 10.2 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10.2 12 2 12 2Z"
                    fill="#7DD3FC"
                    stroke="#0F172A"
                    strokeWidth="1.8"
                  />
                  <ellipse cx="9.8" cy="14" rx="1.4" ry="2.4" fill="#E0F2FE" opacity="0.85" />
                </svg>
              )}
              {oppWonRound && (
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-l from-transparent via-sky-300/15 to-sky-300/35"
                  aria-hidden="true"
                />
              )}
            </div>
            <DualPortraitOverlay
              phase={phase}
              effect={opponent.attackEffect}
              inSpankState={opponent.inSpankState}
              buttockTarget={oppButtockTarget}
              hpDelta={opponent.lastHpDelta}
              shameDelta={opponent.lastShameDelta}
              enteredSpank={opponent.lastEnteredSpank}
              recoveredSpank={opponent.lastRecoveredSpank}
              shieldBlocked={opponent.lastShieldBlocked}
              effectKey={`o-${effectKey}`}
            />
          </div>

          <div className="w-full min-w-0 flex-1 space-y-2.5">
            <div>
              <div className="flex flex-row-reverse flex-wrap items-baseline gap-1.5">
                <span className="truncate text-sm font-black text-white sm:text-base">
                  {opponent.name}
                </span>
                <span className="text-[10px] font-bold text-sky-300">
                  {opponent.roleLabel ?? (isMultiplayer ? '連線對手' : '關主')}
                </span>
              </div>
              {opponent.socialHandle ? (
                <div className="truncate text-[10px] font-medium text-sky-200/85">
                  {opponent.socialHandle}
                </div>
              ) : (
                <div className="truncate text-[10px] text-slate-400">{opponent.tagline}</div>
              )}
            </div>

            <div className="space-y-1.5">
              <StatBar
                label="HP"
                value={opponent.hp}
                maxValue={opponent.maxHp}
                kind="HP"
                align="right"
              />
              <StatBar
                label="羞恥"
                value={opponent.shame}
                maxValue={opponent.maxShame}
                kind="SHAME"
                align="right"
              />
            </div>

            {/* Opponent Status Strip */}
            <div className="flex flex-row-reverse flex-wrap items-center justify-between gap-1.5 rounded-lg border border-slate-700/70 bg-[#0E1629] px-2.5 py-1.5 text-[11px]">
              <span
                className={`font-mono-num font-black ${
                  phase === 'REVEAL' && revealData
                    ? oppIsCorrectInReveal
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                    : opponent.timedOut
                      ? 'text-rose-400'
                      : opponent.answered
                        ? 'text-emerald-400'
                        : oppSecondsLeft <= 3
                          ? 'text-amber-300'
                          : 'text-sky-300'
                }`}
              >
                {phase === 'COUNTDOWN'
                  ? `限時 ${Math.round(opponent.questionDurationMs / 1000)} 秒`
                  : phase === 'REVEAL' && revealData
                    ? oppPickedIndex !== null
                      ? `選 ${OPTION_LETTERS[oppPickedIndex]} · ${oppIsCorrectInReveal ? '答對' : '答錯'}`
                      : '超時未答'
                    : opponent.timedOut
                      ? '已超時'
                      : opponent.answered
                        ? '已鎖定作答！'
                        : isMultiplayer
                          ? `剩 ${oppSecondsLeft} 秒`
                          : '思考作答中⋯⋯'}
              </span>
              <span className="truncate text-[10px] text-slate-400">
                {opponent.abilityName}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Countdown Intro State */}
      {phase === 'COUNTDOWN' && (
        <div className="mt-5 rounded-2xl border border-amber-400/30 bg-[#162038] p-7 text-center shadow-xl sm:p-9">
          <p className="text-xs font-bold tracking-wide text-amber-300">
            無限回合雙血條對決 · {protagonist.name}（HP {protagonist.maxHp} / 羞恥 {protagonist.maxShame}）vs {opponent.name}（HP {opponent.maxHp} / 羞恥 {opponent.maxShame}）
          </p>
          <h2 className="mt-2 text-2xl font-black text-white sm:text-3xl">
            {isMultiplayer
              ? `對決「${opponent.name}」即將開始！`
              : `第 ${teacher.stageNumber} 關 · 迎戰「${opponent.name}」！`}
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">
            不限題數，直到任一方 HP 或羞恥歸零分出勝負。詳細規則請見「規則說明」。
          </p>

          {isMultiplayer && (
            <div className="mx-auto mt-5 max-w-lg rounded-2xl border border-sky-400/35 bg-[#0E1629] p-4 text-center shadow-inner">
              <div className="text-xs font-black tracking-wide text-sky-300">
                與「{opponent.name}」的歷史交戰紀錄
              </div>
              {headToHead && headToHead.totalMatches > 0 ? (
                <div className="mt-2.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-center gap-4 text-base font-black">
                    <span className="font-mono-num text-emerald-400">{headToHead.wins} 勝</span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="font-mono-num text-rose-400">{headToHead.losses} 敗</span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="font-mono-num text-amber-300">{headToHead.ties} 平</span>
                  </div>
                </div>
              ) : (
                <div className="mt-2 text-xs font-bold text-slate-300">
                  首度交手！準備好搶答了嗎？
                </div>
              )}
              <div className="mt-2.5 text-[11px] font-semibold text-amber-300/90">
                即將進入第 1 題⋯⋯
              </div>
            </div>
          )}
        </div>
      )}

      {/* Question & Options Stage */}
      {(phase === 'QUESTION' || phase === 'REVEAL') && question && (
        <div className="mt-4 space-y-3.5">
          {/* Waiting banner when player answered before opponent */}
          {phase === 'QUESTION' &&
            protagonist.answeredIndex !== null &&
            !opponent.answered && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-400/50 bg-sky-950/60 px-4 py-2 text-xs font-bold text-sky-100">
                <span>已鎖定答案，等待「{opponent.name}」作答⋯⋯</span>
                <span className="font-mono-num text-sky-300">
                  {isMultiplayer ? `剩 ${oppSecondsLeft} 秒` : '思考中'}
                </span>
              </div>
            )}

          <div
            className={`rounded-2xl bg-white p-5 text-slate-950 shadow-2xl sm:p-7 ${
              isSpecialQuestion
                ? 'border-4 border-pink-500 ring-4 ring-pink-500/35'
                : 'border border-slate-200'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
              <span className="font-bold text-indigo-700">{question.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num font-bold text-slate-700">
                第 {questionIndex + 1} 題
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono-num">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                <span>{Math.round(questionDurationMs / 1000)} 秒作答</span>
              </span>
            </div>

            <h3
              className="mt-2.5 text-xl font-black leading-snug text-slate-950 sm:text-2xl"
              style={{ textWrap: 'balance' }}
            >
              {question.question}
            </h3>

            {phase === 'REVEAL' && revealData && (
              <div
                className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
                  revealData.isCorrect
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                    : 'border-rose-300 bg-rose-50 text-rose-950'
                }`}
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`font-black ${
                      revealData.isCorrect ? 'text-emerald-800' : 'text-rose-800'
                    }`}
                  >
                    {revealData.isCorrect
                      ? '答對了！'
                      : revealData.wasTimeout
                        ? '時間到未作答！'
                        : '答錯了！'}
                  </span>
                  <span className="rounded-full bg-slate-900/10 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                    雙方已作答 · 自動繼續中⋯⋯
                  </span>
                </div>

                <div className="whitespace-pre-line text-xs leading-relaxed text-slate-800 sm:text-sm">
                  <span className="font-bold text-slate-950">解析：</span>
                  {revealData.explanation}
                </div>
              </div>
            )}
          </div>

          {/* 4 Answer Buttons */}
          <div className="grid gap-3 sm:grid-cols-2">
            {question.options.map((optText, idx) => {
              const isEliminated = eliminatedIndices.includes(idx);
              const isYouPicked = protagonist.answeredIndex === idx;
              const isOppPicked = phase === 'REVEAL' && oppPickedIndex === idx;
              const isCorrect = phase === 'REVEAL' && revealData?.correctIndex === idx;
              const isWrongPicked =
                phase === 'REVEAL' && isYouPicked && revealData?.correctIndex !== idx;

              let btnStyle =
                'border-slate-700/80 bg-[#162038] text-white hover:border-amber-400/70 hover:bg-[#1D2B4B]';
              if (isEliminated && phase === 'QUESTION') {
                btnStyle =
                  'cursor-not-allowed border-slate-800 bg-[#0D1424] text-slate-600 line-through opacity-45';
              } else if (phase === 'QUESTION' && isYouPicked) {
                btnStyle = 'border-amber-400 bg-amber-400/20 text-amber-200 ring-2 ring-amber-400/50';
              } else if (phase === 'REVEAL') {
                if (isCorrect) {
                  btnStyle = 'border-emerald-400 bg-emerald-500/20 text-emerald-100 ring-2 ring-emerald-400';
                } else if (isWrongPicked) {
                  btnStyle = 'border-rose-500 bg-rose-500/20 text-rose-100';
                } else if (isOppPicked) {
                  btnStyle = 'border-sky-400/80 bg-sky-500/15 text-sky-100';
                } else {
                  btnStyle = 'border-slate-800 bg-[#11192E] text-slate-400 opacity-75';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={
                    phase !== 'QUESTION' ||
                    protagonist.answeredIndex !== null ||
                    isEliminated
                  }
                  onClick={() => onSelectAnswer(idx)}
                  className={`group flex min-h-[68px] items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-all active:scale-[0.99] disabled:cursor-default ${btnStyle}`}
                >
                  <div className="flex items-center gap-3.5">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-mono-num text-sm font-black ${
                        isCorrect
                          ? 'bg-emerald-500 text-slate-950'
                          : isWrongPicked
                            ? 'bg-rose-500 text-white'
                            : isYouPicked
                              ? 'bg-amber-400 text-slate-950'
                              : isOppPicked
                                ? 'bg-sky-400 text-slate-950'
                                : isEliminated
                                  ? 'bg-slate-900 text-slate-600'
                                  : 'bg-slate-800 text-slate-200 group-hover:bg-amber-400 group-hover:text-slate-950'
                      }`}
                    >
                      {OPTION_LETTERS[idx]}
                    </span>
                    <span className="text-base font-bold leading-snug">{optText}</span>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                    {isEliminated && phase === 'QUESTION' && (
                      <span className="text-[11px] font-bold text-slate-500">已排除</span>
                    )}
                    {isYouPicked && (
                      <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[11px] font-black text-slate-950">
                        你的選擇
                      </span>
                    )}
                    {isOppPicked && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[11px] font-black ${
                          isCorrect
                            ? 'bg-sky-400 text-slate-950'
                            : 'bg-rose-400 text-slate-950'
                        }`}
                      >
                        {isCorrect ? `${opponent.name}答對` : `${opponent.name}選錯`}
                      </span>
                    )}
                    {phase === 'REVEAL' && isCorrect && (
                      <Check className="h-5 w-5 text-emerald-400" />
                    )}
                    {phase === 'REVEAL' && isWrongPicked && (
                      <X className="h-5 w-5 text-rose-400" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
