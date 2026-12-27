import {
  MATH_QUESTIONS_PART_A,
  type MathCategory,
  type MathQuestionSeed,
  type QuestionDifficulty,
} from './mathQuestionsA.ts';
import { MATH_QUESTIONS_PART_B } from './mathQuestionsB.ts';
import { MATH_QUESTIONS_PART_C } from './mathQuestionsC.ts';

export type TriviaCategory = MathCategory;
export type { MathCategory, QuestionDifficulty };

export interface TriviaQuestion extends MathQuestionSeed {
  isTrapWarning?: boolean;
  isGiveaway?: boolean;
}

export interface BossProfile {
  id: string;
  stageNumber: number;
  unlockRequirementBossId: string | null;
  name: string;
  title: string;
  city: string;
  questionTimeMs: number;
  catchphrase: string;
  spankedTaunt?: string;
  ultimateSpankedTaunt?: string;
  punishLine: string;
  trapMockLine: string;
  clearLine: string;
  stageMechanicLabel?: string;
  isRandomMirrorStage?: boolean;
  appearanceBossId?: string;
}

export interface BossRecordStats {
  wins: number;
  losses: number;
  spankedBoss: number;
  spankedByBoss: number;
  ultimateSpankedBoss?: number;
  ultimateSpankedByBoss?: number;
}

export interface SettlementDetail {
  heartsRemaining: number;
  correctCount: number;
  totalQuestions: number;
  failedQuestionIndex?: number;
  isTrapFailure?: boolean;
  isEarlyFailure?: boolean;
  isUltimateDefeat: boolean;
  ultimateReason?: 'TRAP_QUESTION' | 'EARLY_DEFEAT' | 'SHAME_ZERO' | 'HP_ZERO';
  defeatReason?: 'HP_ZERO' | 'SHAME_ZERO';
  winnerIsPlayer?: boolean;
  playerHp?: number;
  playerShame?: number;
  opponentHp?: number;
  opponentShame?: number;
}

export const GAME_CONFIG = {
  STAGE_COUNT: 11,
  QUESTIONS_PER_MATCH: 10,
  INITIAL_HEARTS: 2,
  INITIAL_HP: 100,
  INITIAL_SHAME: 100,
  NORMAL_DMG_BOTH_CORRECT_SLOW: 6,
  NORMAL_DMG_WRONG_FAST: 10,
  NORMAL_DMG_WRONG_SLOW: 16,
  NORMAL_SPANK_BOTH_CORRECT_SHAME: 15,
  NORMAL_SPANK_WRONG_FAST_SHAME: 22,
  NORMAL_SPANK_WRONG_SLOW_SHAME: 30,
  SPECIAL_DMG_BOTH_CORRECT_HP: 8,
  SPECIAL_DMG_BOTH_CORRECT_SHAME: 22,
  SPECIAL_DMG_WRONG_FAST_SHAME: 25,
  SPECIAL_DMG_WRONG_SLOW_HP: 8,
  SPECIAL_DMG_WRONG_SLOW_SHAME: 20,
  SPECIAL_DMG_WRONG_SLOW_IN_SPANK_SHAME: 35,
  STREAK_HEAL_HP: 15,
  BASE_STAGE_TIME_MS: 15000,
  MIN_STAGE_TIME_MS: 8000,
  MAX_EXTRA_TIME_SKILL_MS: 3000,
  QUESTION_TIME_MS: 15000,
  MULTIPLAYER_DEFAULT_TIME_MS: 12000,
  EARLY_DEFEAT_LAST_QUESTION_INDEX: 5,
  MAX_PUNISH_HITS: 5,
  ULTIMATE_PUNISH_HITS: 8,
};

export interface CharacterDuelStats {
  maxHp: number;
  maxShame: number;
}

/**
 * Every protagonist (6) and boss (11) has unique (maxHp, maxShame) stats,
 * and each character's own maxHp and maxShame differ from each other.
 */
export const CHARACTER_DUEL_STATS: Record<string, CharacterDuelStats> = {
  protag_1: { maxHp: 96, maxShame: 112 },
  protag_2: { maxHp: 118, maxShame: 94 },
  protag_3: { maxHp: 102, maxShame: 124 },
  protag_4: { maxHp: 108, maxShame: 88 },
  protag_5: { maxHp: 92, maxShame: 106 },
  protag_6: { maxHp: 114, maxShame: 98 },
  boss_mai: { maxHp: 85, maxShame: 100 },
  boss_student: { maxHp: 95, maxShame: 82 },
  boss_saori: { maxHp: 105, maxShame: 116 },
  boss_teacher: { maxHp: 115, maxShame: 90 },
  boss_mio: { maxHp: 100, maxShame: 130 },
  boss_anchor: { maxHp: 125, maxShame: 104 },
  boss_kotone: { maxHp: 112, maxShame: 138 },
  boss_queen: { maxHp: 135, maxShame: 118 },
  boss_luna: { maxHp: 128, maxShame: 146 },
  boss_reina: { maxHp: 142, maxShame: 126 },
  boss_mirror: { maxHp: 150, maxShame: 134 },
};

export function getCharacterDuelStats(characterId?: string | null): CharacterDuelStats {
  if (characterId && CHARACTER_DUEL_STATS[characterId]) {
    return CHARACTER_DUEL_STATS[characterId];
  }
  return { maxHp: GAME_CONFIG.INITIAL_HP, maxShame: GAME_CONFIG.INITIAL_SHAME };
}

export type DuelAttackEffect =
  | 'NONE'
  | 'HIT_SMALL'
  | 'HIT_NORMAL'
  | 'HIT_BIG'
  | 'SPANK_ENTER'
  | 'SPANK_HIT'
  | 'DUAL_ENTER_AND_SPANK'
  | 'FIRE_SMALL'
  | 'FIRE_NORMAL'
  | 'FIRE_BIG'
  | 'DUAL_ENTER_AND_FIRE'
  | 'SPANK_HEAVY_FIRE';

export interface DuelFighterInput {
  isCorrect: boolean;
  elapsedMs: number;
  hp: number;
  shame: number;
  maxHp?: number;
  maxShame?: number;
  inSpankState: boolean;
  shieldAvailable?: boolean;
}

export interface DuelFighterOutcome {
  nextHp: number;
  nextShame: number;
  nextInSpankState: boolean;
  hpDelta: number;
  shameDelta: number;
  attackEffect: DuelAttackEffect;
  enteredSpankState: boolean;
  recoveredFromSpankState: boolean;
  shieldBlocked: boolean;
  outcomeTag: string;
  isWinner: boolean;
  summaryText: string;
}

export interface DuelRoundResolution {
  a: DuelFighterOutcome;
  b: DuelFighterOutcome;
  isSpecialQuestion: boolean;
  roundHeadline: string;
  fasterSide: 'A' | 'B' | 'NONE';
}

export function getDuelDefeatInfo(
  hp: number,
  shame: number,
): { defeated: boolean; isUltimate: boolean; reason: '' | 'HP_ZERO' | 'SHAME_ZERO' } {
  if (shame <= 0) {
    return { defeated: true, isUltimate: true, reason: 'SHAME_ZERO' };
  }
  if (hp <= 0) {
    return { defeated: true, isUltimate: false, reason: 'HP_ZERO' };
  }
  return { defeated: false, isUltimate: false, reason: '' };
}

function applyShieldIfNeeded(
  hpDelta: number,
  shieldAvailable: boolean,
): { finalHpDelta: number; shieldBlocked: boolean } {
  if (hpDelta < 0 && shieldAvailable) {
    return { finalHpDelta: 0, shieldBlocked: true };
  }
  return { finalHpDelta: hpDelta, shieldBlocked: false };
}

export function resolveDuelRound(params: {
  isSpecialQuestion: boolean;
  a: DuelFighterInput;
  b: DuelFighterInput;
  aLabel?: string;
  bLabel?: string;
  tieBreakWinner?: 'A' | 'B';
}): DuelRoundResolution {
  const {
    isSpecialQuestion,
    a,
    b,
    aLabel = '你',
    bLabel = '對手',
    tieBreakWinner = 'A',
  } = params;

  const getMaxHp = (f: DuelFighterInput) => Math.max(1, f.maxHp ?? GAME_CONFIG.INITIAL_HP);
  const getMaxShame = (f: DuelFighterInput) => Math.max(1, f.maxShame ?? GAME_CONFIG.INITIAL_SHAME);

  const makeNoChange = (f: DuelFighterInput, label: string): DuelFighterOutcome => ({
    nextHp: Math.max(0, Math.min(getMaxHp(f), f.hp)),
    nextShame: Math.max(0, Math.min(getMaxShame(f), f.shame)),
    nextInSpankState: f.inSpankState,
    hpDelta: 0,
    shameDelta: 0,
    attackEffect: 'NONE',
    enteredSpankState: false,
    recoveredFromSpankState: false,
    shieldBlocked: false,
    outcomeTag: 'BOTH_WRONG',
    isWinner: false,
    summaryText: `${label}未命中`,
  });

  // 1. 雙方答錯：沒有事情發生
  if (!a.isCorrect && !b.isCorrect) {
    return {
      a: makeNoChange(a, aLabel),
      b: makeNoChange(b, bLabel),
      isSpecialQuestion,
      roundHeadline: '雙方皆答錯，沒有事情發生！',
      fasterSide: 'NONE',
    };
  }

  let fasterSide: 'A' | 'B';
  if (a.elapsedMs < b.elapsedMs) {
    fasterSide = 'A';
  } else if (b.elapsedMs < a.elapsedMs) {
    fasterSide = 'B';
  } else {
    fasterSide = tieBreakWinner;
  }

  const buildWinner = (f: DuelFighterInput, tag: string): DuelFighterOutcome => {
    const recovered = f.inSpankState;
    return {
      nextHp: Math.max(0, Math.min(getMaxHp(f), f.hp)),
      nextShame: Math.max(0, Math.min(getMaxShame(f), f.shame)),
      nextInSpankState: false,
      hpDelta: 0,
      shameDelta: 0,
      attackEffect: 'NONE',
      enteredSpankState: false,
      recoveredFromSpankState: recovered,
      shieldBlocked: false,
      outcomeTag: recovered ? 'RECOVERED' : tag,
      isWinner: true,
      summaryText: recovered ? '獲勝！回復一般狀態' : tag === 'WIN_FAST' ? '搶答較快獲勝' : '對手答錯獲勝',
    };
  };

  // 2. 雙方答對
  if (a.isCorrect && b.isCorrect) {
    const aWins = fasterSide === 'A';
    const winner = aWins ? a : b;
    const loser = aWins ? b : a;
    const winnerName = aWins ? aLabel : bLabel;
    const loserName = aWins ? bLabel : aLabel;

    const winnerOut = buildWinner(winner, 'WIN_FAST');
    let rawHpDelta = 0;
    let rawShameDelta = 0;
    let effect: DuelAttackEffect = 'HIT_SMALL';
    let tag = 'DEFEND_HIT';
    let headline = '';
    let summaryText = '';

    // 只要進入打屁股狀態，任何題目被攻擊都只扣羞恥值
    if (loser.inSpankState) {
      rawShameDelta = -(isSpecialQuestion
        ? GAME_CONFIG.SPECIAL_DMG_BOTH_CORRECT_SHAME
        : GAME_CONFIG.NORMAL_SPANK_BOTH_CORRECT_SHAME);
      effect = 'SPANK_HIT';
      tag = 'SHAME_HIT';
      summaryText = `打屁股攻擊 羞恥 ${rawShameDelta}`;
      headline = `雙方答對！${loserName}處於打屁股狀態，羞恥值減少 ${Math.abs(rawShameDelta)}！`;
    } else if (!isSpecialQuestion) {
      rawHpDelta = -GAME_CONFIG.NORMAL_DMG_BOTH_CORRECT_SLOW;
      effect = 'HIT_SMALL';
      tag = 'DEFEND_HIT';
      summaryText = `防守減傷 HP ${rawHpDelta}`;
      headline = `雙方答對！${winnerName}較快發動攻擊，${loserName}防守減少 ${Math.abs(rawHpDelta)} HP`;
    } else {
      rawHpDelta = -GAME_CONFIG.SPECIAL_DMG_BOTH_CORRECT_HP;
      effect = 'HIT_NORMAL';
      tag = 'NORMAL_HIT';
      summaryText = `一般傷害 HP ${rawHpDelta}`;
      headline = `特殊題雙方答對！${loserName}未處於打屁股狀態，減少 ${Math.abs(rawHpDelta)} HP`;
    }

    const { finalHpDelta, shieldBlocked } = applyShieldIfNeeded(rawHpDelta, Boolean(loser.shieldAvailable));
    const loserOut: DuelFighterOutcome = {
      nextHp: Math.max(0, Math.min(getMaxHp(loser), loser.hp + finalHpDelta)),
      nextShame: Math.max(0, Math.min(getMaxShame(loser), loser.shame + rawShameDelta)),
      nextInSpankState: loser.inSpankState,
      hpDelta: finalHpDelta,
      shameDelta: rawShameDelta,
      attackEffect: shieldBlocked && rawShameDelta === 0 ? 'NONE' : effect,
      enteredSpankState: false,
      recoveredFromSpankState: false,
      shieldBlocked,
      outcomeTag: shieldBlocked ? 'SHIELD_BLOCK' : tag,
      isWinner: false,
      summaryText: shieldBlocked ? '心靈守護抵銷傷害！' : summaryText,
    };

    return {
      a: aWins ? winnerOut : loserOut,
      b: aWins ? loserOut : winnerOut,
      isSpecialQuestion,
      roundHeadline: shieldBlocked ? `${loserName}發動心靈守護，抵銷了 ${winnerName} 的攻擊！` : headline,
      fasterSide,
    };
  }

  // 3. 一方答對、一方答錯
  const aWins = a.isCorrect;
  const winner = aWins ? a : b;
  const loser = aWins ? b : a;
  const winnerName = aWins ? aLabel : bLabel;
  const loserName = aWins ? bLabel : aLabel;
  const loserWasFaster = loser.elapsedMs < winner.elapsedMs;

  const winnerOut = buildWinner(winner, 'WIN_OPP_WRONG');
  let rawHpDelta = 0;
  let rawShameDelta = 0;
  let nextInSpank = loser.inSpankState;
  let enteredSpank = false;
  let effect: DuelAttackEffect = 'HIT_NORMAL';
  let tag = 'NORMAL_HIT';
  let headline = '';
  let summaryText = '';

  // 只要處於打屁股狀態，任何回合被攻擊都只扣羞恥值並觸發打屁股手掌演出
  if (loser.inSpankState) {
    if (isSpecialQuestion) {
      rawShameDelta = -(loserWasFaster
        ? GAME_CONFIG.SPECIAL_DMG_WRONG_FAST_SHAME
        : GAME_CONFIG.SPECIAL_DMG_WRONG_SLOW_IN_SPANK_SHAME);
      effect = 'SPANK_HIT';
      tag = 'SHAME_HIT';
      summaryText = `打屁股攻擊 羞恥 ${rawShameDelta}`;
      headline = loserWasFaster
        ? `特殊題！${loserName}在打屁股狀態又答錯，羞恥值減少 ${Math.abs(rawShameDelta)}！`
        : `特殊題重擊！${loserName}在打屁股狀態被先答對命中，羞恥值大幅減少 ${Math.abs(rawShameDelta)}！`;
    } else {
      rawShameDelta = -(loserWasFaster
        ? GAME_CONFIG.NORMAL_SPANK_WRONG_FAST_SHAME
        : GAME_CONFIG.NORMAL_SPANK_WRONG_SLOW_SHAME);
      effect = 'SPANK_HIT';
      tag = 'SHAME_HIT';
      summaryText = `打屁股攻擊 羞恥 ${rawShameDelta}`;
      headline = loserWasFaster
        ? `${loserName}處於打屁股狀態答錯，改扣羞恥值 ${Math.abs(rawShameDelta)}！`
        : `${winnerName}答對又較快！${loserName}處於打屁股狀態，羞恥值大幅減少 ${Math.abs(rawShameDelta)}！`;
    }
  } else if (!isSpecialQuestion) {
    if (loserWasFaster) {
      rawHpDelta = -GAME_CONFIG.NORMAL_DMG_WRONG_FAST;
      effect = 'HIT_NORMAL';
      tag = 'NORMAL_HIT';
      summaryText = `一般攻擊 HP ${rawHpDelta}`;
      headline = `${loserName}答錯但較快，${winnerName}發動一般攻擊（${loserName} HP ${rawHpDelta}）`;
    } else {
      rawHpDelta = -GAME_CONFIG.NORMAL_DMG_WRONG_SLOW;
      effect = 'HIT_BIG';
      tag = 'BIG_HIT';
      summaryText = `大攻擊！HP ${rawHpDelta}`;
      headline = `${winnerName}答對又較快！發動大攻擊（${loserName} HP ${rawHpDelta}）`;
    }
  } else {
    if (loserWasFaster) {
      nextInSpank = true;
      enteredSpank = true;
      effect = 'SPANK_ENTER';
      tag = 'SPANK_ENTER';
      summaryText = '進入打屁股狀態！';
      headline = `特殊題！${loserName}搶快答錯，進入「打屁股狀態」！`;
    } else {
      nextInSpank = true;
      enteredSpank = true;
      rawHpDelta = -GAME_CONFIG.SPECIAL_DMG_WRONG_SLOW_HP;
      rawShameDelta = -GAME_CONFIG.SPECIAL_DMG_WRONG_SLOW_SHAME;
      effect = 'DUAL_ENTER_AND_SPANK';
      tag = 'DUAL_HIT';
      summaryText = `進入打屁股 · HP ${rawHpDelta} / 羞恥 ${rawShameDelta}`;
      headline = `特殊題！${winnerName}答對又較快，${loserName}進入打屁股狀態並減少 ${Math.abs(rawHpDelta)} HP 與 ${Math.abs(rawShameDelta)} 羞恥！`;
    }
  }

  const { finalHpDelta, shieldBlocked } = applyShieldIfNeeded(rawHpDelta, Boolean(loser.shieldAvailable));
  const loserOut: DuelFighterOutcome = {
    nextHp: Math.max(0, Math.min(getMaxHp(loser), loser.hp + finalHpDelta)),
    nextShame: Math.max(0, Math.min(getMaxShame(loser), loser.shame + rawShameDelta)),
    nextInSpankState: nextInSpank,
    hpDelta: finalHpDelta,
    shameDelta: rawShameDelta,
    attackEffect: shieldBlocked && rawShameDelta === 0 && !enteredSpank ? 'NONE' : effect,
    enteredSpankState: enteredSpank,
    recoveredFromSpankState: false,
    shieldBlocked,
    outcomeTag: shieldBlocked ? 'SHIELD_BLOCK' : tag,
    isWinner: false,
    summaryText: shieldBlocked
      ? rawShameDelta < 0 || enteredSpank
        ? `護盾擋下 HP！${rawShameDelta < 0 ? `羞恥 ${rawShameDelta}` : '仍進入打屁股狀態'}`
        : '心靈守護抵銷攻擊！'
      : summaryText,
  };

  return {
    a: aWins ? winnerOut : loserOut,
    b: aWins ? loserOut : winnerOut,
    isSpecialQuestion,
    roundHeadline: shieldBlocked
      ? `${loserName}觸發心靈守護擋下了血量傷害！${enteredSpank ? `但仍進入打屁股狀態（羞恥 ${rawShameDelta}）` : ''}`
      : headline,
    fasterSide,
  };
}

export interface BossSimulatedAnswer {
  optionIndex: number; // 0..3
  isCorrect: boolean;
  delayMs: number;
}

/**
 * Simulates a strong, fast human-like Boss/teacher answering a question in real time.
 * Higher stages react even faster and maintain near-perfect accuracy.
 */
export function simulateBossAnswer(
  stageNumber: number,
  question: TriviaQuestion,
  durationMs: number,
  rng: () => number = createTimeSeededRng(),
): BossSimulatedAnswer {
  const s = Math.max(1, Math.min(GAME_CONFIG.STAGE_COUNT, Math.round(stageNumber)));
  // Smooth human-like accuracy: Stage 1 ~64.6%, ramping gently so Stage 11 (final boss) matches old Stage 6 (~90.6%)
  let accuracy = 0.62 + s * 0.026;
  if (question.isGiveaway || question.difficulty === 'EASY') {
    accuracy += 0.05;
  } else if (question.difficulty === 'HARD') {
    accuracy -= 0.04;
  }
  if (question.isTrapWarning) {
    accuracy += 0.02;
  }
  accuracy = Math.max(0.58, Math.min(0.91, accuracy));

  const isCorrect = rng() < accuracy;
  const wrongIndices = [0, 1, 2, 3].filter((i) => i !== question.correctIndex);
  const optionIndex = isCorrect
    ? question.correctIndex
    : wrongIndices[Math.floor(rng() * wrongIndices.length)] ?? 0;

  // Stages 2-4: noticeably faster boss reactions, strictly capped at 5 seconds (5000ms)
  let delayMs: number;
  if (s >= 2 && s <= 4) {
    const stageRanges: Record<number, { min: number; max: number }> = {
      2: { min: 2600, max: 4800 },
      3: { min: 2300, max: 4500 },
      4: { min: 2000, max: 4200 },
    };
    const range = stageRanges[s];
    let raw = range.min + rng() * (range.max - range.min);
    if (question.difficulty === 'EASY' || question.isGiveaway) {
      raw -= 300;
    } else if (question.difficulty === 'HARD') {
      raw += 300;
    }
    if (!isCorrect && rng() < 0.25) {
      raw -= 400;
    }
    delayMs = Math.max(1200, Math.min(5000, durationMs - 700, Math.round(raw)));
  } else {
    // Balanced reaction speed ratio: Stage 1 relaxed (~5.5-8.7s of 15s), Stage 11 matches old Stage 6 (~1.6-2.8s of 10s)
    const minRatio = Math.max(0.16, 0.39 - s * 0.021);
    const maxRatio = Math.max(0.28, 0.61 - s * 0.03);
    let ratio = minRatio + rng() * (maxRatio - minRatio);

    if (question.difficulty === 'EASY' || question.isGiveaway) {
      ratio -= 0.03;
    } else if (question.difficulty === 'HARD') {
      ratio += 0.04;
    }

    // Blunders occasionally happen quickly (like a real player misclicking)
    if (!isCorrect && rng() < 0.25) {
      ratio -= 0.05;
    }

    const clampedRatio = Math.max(0.15, Math.min(0.72, ratio));
    delayMs = Math.max(1200, Math.min(durationMs - 700, Math.round(durationMs * clampedRatio)));
  }

  return {
    optionIndex,
    isCorrect,
    delayMs,
  };
}

export function getStageQuestionTimeMs(stageNumber: number): number {
  const clamped = Math.max(1, Math.min(GAME_CONFIG.STAGE_COUNT, Math.round(stageNumber)));
  // Smooth step-down: S1-2: 15s, S3-4: 14s, S5-6: 13s, S7-8: 12s, S9-10: 11s, S11 (final boss): 10s
  return Math.max(GAME_CONFIG.MIN_STAGE_TIME_MS, (15 - Math.floor((clamped - 1) / 2)) * 1000);
}

export type ProtagonistPunishStatus = 'NORMAL' | 'PUNISHED' | 'ULTIMATE_PUNISHED';

export type ProtagonistAbilityKind =
  | 'ELIMINATE_TWO'
  | 'HEART_SHIELD'
  | 'TIME_BOOST'
  | 'STREAK_HEAL'
  | 'EXTRA_TIME_ALL'
  | 'ELIMINATE_AND_TIME';

export interface ProtagonistAbility {
  protagonistId: string;
  kind: ProtagonistAbilityKind;
  name: string;
  shortLabel: string;
  summary: string;
  isActiveSkill: boolean;
  passiveExtraTimeMs?: number;
  activeTimeBoostMs?: number;
}

export const PROTAGONIST_ABILITIES: Record<string, ProtagonistAbility> = {
  protag_1: {
    protagonistId: 'protag_1',
    kind: 'ELIMINATE_TWO',
    name: '精密驗算',
    shortLabel: '主動 · 刪去兩錯項（限1次）',
    summary: '每場測驗可發動 1 次「精密驗算」，自動排除 2 個錯誤選項，大幅提高作答準確率。',
    isActiveSkill: true,
  },
  protag_2: {
    protagonistId: 'protag_2',
    kind: 'HEART_SHIELD',
    name: '心靈守護',
    shortLabel: '被動 · 抵銷 1 次 HP 傷害',
    summary: '每場對決擁有 1 次「心靈守護」護盾，受到攻擊時自動抵銷一次 HP 傷害（羞恥值與打屁股狀態仍依規則計算）。',
    isActiveSkill: false,
  },
  protag_3: {
    protagonistId: 'protag_3',
    kind: 'TIME_BOOST',
    name: '冷靜凍結',
    shortLabel: '主動 · 當題 +3 秒（限1次）',
    summary: '每場對決可發動 1 次「冷靜凍結」，立即為目前題目延長 +3 秒思考時間（上限 3 秒）。',
    isActiveSkill: true,
    activeTimeBoostMs: Math.min(GAME_CONFIG.MAX_EXTRA_TIME_SKILL_MS, 3000),
  },
  protag_4: {
    protagonistId: 'protag_4',
    kind: 'STREAK_HEAL',
    name: '暖陽補血',
    shortLabel: '被動 · 4連對回 15 HP（限1次）',
    summary: '每場累積連續答對達 4 題時，若目前 HP 低於上限，自動回復 +15 HP（每場最多 1 次）。',
    isActiveSkill: false,
  },
  protag_5: {
    protagonistId: 'protag_5',
    kind: 'EXTRA_TIME_ALL',
    name: '疾風裕度',
    shortLabel: '被動 · 每題固定 +2 秒',
    summary: '在極限倒數中保持超前步調，全場每道數學題的作答時限固定額外增加 +2 秒。',
    isActiveSkill: false,
    passiveExtraTimeMs: Math.min(GAME_CONFIG.MAX_EXTRA_TIME_SKILL_MS, 2000),
  },
  protag_6: {
    protagonistId: 'protag_6',
    kind: 'ELIMINATE_AND_TIME',
    name: '靈感瞬察',
    shortLabel: '主動 · 排1錯項 +2 秒（限1次）',
    summary: '每場測驗可發動 1 次「靈感瞬察」，立即排除 1 個錯誤選項並替當題延長 +2 秒思考時間（上限 3 秒）。',
    isActiveSkill: true,
    activeTimeBoostMs: Math.min(GAME_CONFIG.MAX_EXTRA_TIME_SKILL_MS, 2000),
  },
};

export function getProtagonistAbility(protagonistId?: string | null): ProtagonistAbility {
  if (protagonistId && PROTAGONIST_ABILITIES[protagonistId]) {
    return PROTAGONIST_ABILITIES[protagonistId];
  }
  return PROTAGONIST_ABILITIES.protag_1;
}

export function getProtagonistQuestionDurationMs(
  baseDurationMs: number,
  protagonistId?: string | null,
): number {
  const ability = getProtagonistAbility(protagonistId);
  const passiveBonus = Math.min(
    GAME_CONFIG.MAX_EXTRA_TIME_SKILL_MS,
    Math.max(0, ability.passiveExtraTimeMs ?? 0),
  );
  return Math.max(GAME_CONFIG.MIN_STAGE_TIME_MS, baseDurationMs + passiveBonus);
}

export interface CharacterDefaultTexts {
  catchphrase: string;
  winTaunt: string;
  lossTaunt: string;
}

export const DEFAULT_PROTAGONIST_TEXTS: Record<string, CharacterDefaultTexts> = {
  protag_1: {
    catchphrase: '解題步驟已經全部就緒！今天的 10 道數學題我一定會穩穩過關！',
    winTaunt: '「太好了！每題都算得清清楚楚，成功過關啦！」',
    lossTaunt: '「嗚⋯⋯剛剛被打屁股了，我的小屁股還紅通通的，先請其他主角幫我接力吧⋯⋯」',
  },
  protag_2: {
    catchphrase: '深呼吸放輕鬆，即使偶爾算錯一次，心靈守護也會撐住我的！',
    winTaunt: '「耶！順利通過這關老師的數學考驗囉！」',
    lossTaunt: '「嗚哇⋯⋯挑戰失敗被打屁股了！小屁股當眾紅撲撲的好丟臉，快點選其他主角替我繼續挑戰吧⋯⋯」',
  },
  protag_3: {
    catchphrase: '面對倒數計時保持冷靜，關鍵時刻就用冷靜凍結爭取 +3 秒思考空間。',
    winTaunt: '「計算毫無誤差，這關的測驗順利完成了。」',
    lossTaunt: '「剛剛被老師打屁股了⋯⋯我的小屁股還留著羞人的溫度，請換其他主角幫我接手關卡吧。」',
  },
  protag_4: {
    catchphrase: '只要保持穩定的連對節奏，就能把愛心能量補回來，一起加油吧！',
    winTaunt: '「大成功！開心通過老師的數學關卡囉！」',
    lossTaunt: '「哎呀～被打屁股好害羞喔！我的小屁股現在紅通通的，先讓其他主角幫忙過關吧！」',
  },
  protag_5: {
    catchphrase: '多出兩秒的充裕時間，不管是四則運算還是應用題都能穩穩拿下！',
    winTaunt: '「節奏完全掌握在手裡，這關輕鬆通關！」',
    lossTaunt: '「失手被打屁股了⋯⋯當眾這樣好丟臉，請改選其他主角繼續把關卡破下去吧。」',
  },
  protag_6: {
    catchphrase: '看穿選項破綻再爭取額外兩秒！這場數學對決的節奏就由我來主導！',
    winTaunt: '「漂亮！靈感瞬察發揮得恰到好處，完美過關！」',
    lossTaunt: '「哎呀呀⋯⋯剛剛被打屁股了，我的小屁股還感覺得到手掌的溫度好害羞，先交給其他主角繼續闖關吧！」',
  },
};

export interface ProtagonistLobbyMonologue {
  moodLabel: string;
  monologue: string;
}

const PROTAGONIST_DEFEATED_MONOLOGUES: Record<
  string,
  { punished: string; ultimatePunished: string }
> = {
  protag_1: {
    punished:
      '「嗚⋯⋯剛剛數學測驗失手被打屁股了！我的小屁股現在紅通通又好害羞，拜託請先選其他主角幫我繼續闖關吧！」',
    ultimatePunished:
      '「嗚嗚⋯⋯被施以終極打屁股，我的小屁股連隔著內褲都覺得好燙好害羞⋯⋯先讓其他主角代替我挑戰吧！」',
  },
  protag_2: {
    punished:
      '「嗚哇⋯⋯剛才大意算錯被打屁股了，小屁股紅撲撲的讓我遮都遮不住⋯⋯快選其他主角幫我挑戰接下來的關卡喔！」',
    ultimatePunished:
      '「終極打屁股太羞人了啦⋯⋯小屁股發燙連內褲磨到都好難為情，請快選其他主角去贏回來吧！」',
  },
  protag_3: {
    punished:
      '「這次計算失準被打屁股了⋯⋯我的小屁股還留著令人害羞的掌印，請先挑選其他主角繼續推進關卡。」',
    ultimatePunished:
      '「承受完終極打屁股後，我的小屁股隔著內褲都覺得好羞恥⋯⋯實在太丟臉了，請更換其他主角接力應戰。」',
  },
  protag_4: {
    punished:
      '「哎呀～剛剛被打屁股了啦！我的小屁股紅撲撲的好丟臉⋯⋯請你先選擇其他主角替我繼續加油喔！」',
    ultimatePunished:
      '「嗚嗚⋯⋯終極打屁股真的好丟臉喔！我的小屁股跟內褲之間貼得好熱，臉都紅到耳根了，快選其他主角去挑戰老師吧！」',
  },
  protag_5: {
    punished:
      '「配速出錯被打屁股了⋯⋯在大家面前被拍小屁股好丟人，請先選擇其他主角繼續完成這場數學挑戰！」',
    ultimatePunished:
      '「好不容易撐完終極打屁股了⋯⋯隔著內褲都能感覺到小屁股紅通通的樣子好羞恥，先交給其他主角繼續推進關卡吧！」',
  },
  protag_6: {
    punished:
      '「哎呀～難得算錯被打屁股了⋯⋯我的小屁股隔著內褲都還覺得好燙好害羞，請點選其他主角幫我繼續闖關喔！」',
    ultimatePunished:
      '「終極打屁股實在太讓人害羞了⋯⋯我的小屁股連隔著內褲都一陣發燙，現在只想把臉藏起來，先讓其他主角接手吧！」',
  },
};

export function getProtagonistLobbyMonologue(
  protagonistId: string,
  punishStatus: ProtagonistPunishStatus,
  customCatchphrase?: string,
): ProtagonistLobbyMonologue {
  if (punishStatus === 'ULTIMATE_PUNISHED') {
    const line =
      PROTAGONIST_DEFEATED_MONOLOGUES[protagonistId]?.ultimatePunished ??
      PROTAGONIST_DEFEATED_MONOLOGUES.protag_1.ultimatePunished;
    return {
      moodLabel: '挑戰失敗 · 羞紅小屁股',
      monologue: line,
    };
  }
  if (punishStatus === 'PUNISHED') {
    const line =
      PROTAGONIST_DEFEATED_MONOLOGUES[protagonistId]?.punished ??
      PROTAGONIST_DEFEATED_MONOLOGUES.protag_1.punished;
    return {
      moodLabel: '挑戰失敗 · 被打屁股了',
      monologue: line,
    };
  }
  const baseLine =
    customCatchphrase?.trim() ||
    DEFAULT_PROTAGONIST_TEXTS[protagonistId]?.catchphrase ||
    '準備好接受國小數學闖關考驗了嗎？';
  const formatted = baseLine.startsWith('「') ? baseLine : `「${baseLine}」`;
  return {
    moodLabel: '準備就緒 · 角色自述',
    monologue: formatted,
  };
}

export const BOSS_PROFILES: BossProfile[] = [
  {
    id: 'boss_mai',
    stageNumber: 1,
    unlockRequirementBossId: null,
    name: '葉月舞',
    title: '體育股長',
    city: '第一考場 · 操場走廊',
    questionTimeMs: getStageQuestionTimeMs(1),
    stageMechanicLabel: '15 秒計時 · 基礎混合計算',
    catchphrase: '第 1 關交給本體育股長守關啦！加減乘除都要算快一點，輸了可是要接受小懲罰的喔～♪',
    spankedTaunt: '哎呀～上次小屁股才被我拍紅過，現在又敢走回走廊挑戰啦？這次可別再害羞得求饒喔♪',
    ultimateSpankedTaunt: '哇～你可是被本體育股長執行過終極打屁股的人呢！上次紅撲撲的樣子我還記得清清楚楚喔，再來一次嗎？♪',
    punishLine: '「嘿嘿～連基礎算術都算輸體育股長喔？乖乖把小屁股翹高，啪～讓大家看看你羞紅的樣子吧♪」',
    trapMockLine: '體育股長吹了聲口哨調侃：「這題明明這麼簡單，你竟然還算錯！看清楚怎麼算吧：」',
    clearLine: '「哇，比我吹哨子還快！下一關的限時可會少 1 秒喔！」',
  },
  {
    id: 'boss_student',
    stageNumber: 2,
    unlockRequirementBossId: 'boss_mai',
    name: '蘇晴嵐',
    title: '資優生',
    city: '第二考場 · 校園圖書館',
    questionTimeMs: getStageQuestionTimeMs(2),
    stageMechanicLabel: '15 秒計時 · 小數與單位試煉',
    catchphrase: '歡迎來到第 2 關，我是全校第一的資優生。小數與單位概念我都準備好了，可別算得比我慢喔！',
    spankedTaunt: '哼哼，還記得上次在圖書館被翹起小屁股受罰的畫面嗎？才剛消紅又來挑戰，勇氣很可愛呢～',
    ultimateSpankedTaunt: '天哪，你就是那位在圖書館被資優生終極打屁股 8 下的挑戰者吧？害羞發抖的模樣我記在筆記本裡了喔！',
    punishLine: '「這麼基礎的步驟也算錯啦？乖乖在圖書館翹起小屁股接受羞羞的小懲罰囉！」',
    trapMockLine: '資優生推了推筆記本調侃道：「這題難度明明超親民，你還是粗心！來對照正解吧：」',
    clearLine: '「滿分精神可嘉！接下來就換下一位關主上場考驗你了。」',
  },
  {
    id: 'boss_saori',
    stageNumber: 3,
    unlockRequirementBossId: 'boss_student',
    name: '橘紗織',
    title: '溫柔數學老師',
    city: '第三考場 · 教職員辦公室',
    questionTimeMs: getStageQuestionTimeMs(3),
    stageMechanicLabel: '14 秒計時 · 分數與單位換算',
    catchphrase: '第 3 關每題 14 秒，考題包含分數與單位換算，萬一答輸老師會有小小懲罰喔，記得看仔細♪',
    spankedTaunt: '哎呀～小屁股上次才被老師輕拍過呢，臉紅的樣子真令人難忘，今天還要再來重溫嗎♪',
    ultimateSpankedTaunt: '呵呵，在教職員辦公室領過終極打屁股的你，一走進門是不是還覺得小屁股隱隱發燙呀？老師隨時準備好了喔♪',
    punishLine: '「哎呀，怎麼算到一半就失誤了呢？啪～老師會慢悠悠地輕拍你的小屁股，讓你害羞到記進心裡喔。」',
    trapMockLine: '橘老師掩嘴輕笑調侃：「這道題其實只是小小陷阱呢，怎麼還答錯呀？來看看吧：」',
    clearLine: '「細心度提升很多呢！老師很期待你在後面關卡的表現喔。」',
  },
  {
    id: 'boss_teacher',
    stageNumber: 4,
    unlockRequirementBossId: 'boss_saori',
    name: '顧若琳',
    title: '幾何數理老師',
    city: '第四考場 · 數理實驗教室',
    questionTimeMs: getStageQuestionTimeMs(4),
    stageMechanicLabel: '14 秒計時 · 幾何與度量實戰',
    catchphrase: '來到第 4 關，每題限時 14 秒，幾何與單位計算混合登場，粗心失敗可是會有小小懲罰的喔！',
    spankedTaunt: '上次站在講台上被大家看著打屁股，應該很丟臉吧？既然還敢走回來，就別讓老師失望囉！',
    ultimateSpankedTaunt: '哦？連講台終極打屁股都親身體驗過了還敢再來？小屁股的手感紀錄還留在老師點名簿上呢！',
    punishLine: '「上課講過的觀念全忘了嗎？不用找藉口，直接上講台對著大家翹好小屁股，讓老師確認手感吧！」',
    trapMockLine: '顧老師敲了敲黑板冷笑：「這麼直覺的題目竟然還算錯？看清楚步驟：」',
    clearLine: '「幾何與邏輯觀念非常清晰！不過後面的時間會越來越緊迫喔。」',
  },
  {
    id: 'boss_mio',
    stageNumber: 5,
    unlockRequirementBossId: 'boss_teacher',
    name: '神崎澪',
    title: '電競實況主',
    city: '第五考場 · 實況攝影棚',
    questionTimeMs: getStageQuestionTimeMs(5),
    stageMechanicLabel: '13 秒快問快答 · 實況演算',
    catchphrase: '哈囉觀眾朋友～第 5 關每題 13 秒！實況鏡頭對準你囉，輸給實況主就要現場領罰喔～',
    spankedTaunt: '直播間觀眾都記得你上次被打屁股臉紅的剪輯呢！今天還要再貢獻一段新精華給大家看嗎～',
    ultimateSpankedTaunt: '各位觀眾快看～上次在實況裡慘吃終極打屁股 8 下的挑戰者又回來送鏡頭啦！小屁股準備好上鏡了嗎？',
    punishLine: '「哈哈哈～手速跟不上我對吧！啪～當著實況觀眾拍打小屁股的畫面，臉紅的樣子全拍進去囉！」',
    trapMockLine: '神崎澪對著麥克風大笑調侃：「明明是考驗細心度的小陷阱題，結果真的被嚇到算錯啦！看算式吧：」',
    clearLine: '「哇這波心算手速太強了吧！連實況主都輸給你了！」',
  },
  {
    id: 'boss_anchor',
    stageNumber: 6,
    unlockRequirementBossId: 'boss_mio',
    name: '溫雪菲',
    title: '新聞主播',
    city: '第六考場 · 新聞演播廳',
    questionTimeMs: getStageQuestionTimeMs(6),
    stageMechanicLabel: '13 秒實況考驗 · 臨場心算',
    catchphrase: '各位觀眾晚安，進入第 6 關，每題 13 秒！全國轉播正在進行，一旦失誤會有小小懲罰喔！',
    spankedTaunt: '先前您在演播廳公開被打屁股的畫面，收視率可是相當亮眼喔。這次想好要怎麼保護小屁股了嗎？',
    ultimateSpankedTaunt: '插播快報！曾在本台公開領受終極打屁股懲罰的選手再次登場囉～這次可別讓全國觀眾再笑一次呢！',
    punishLine: '「即時快報！挑戰者在直播中失手落敗，現場立刻公開執行小屁股特別懲罰！」',
    trapMockLine: '主播對著鏡頭微笑調侃：「這題明明只是常見的小陷阱，竟然還是失守了呢，讓大家看看怎麼算：」',
    clearLine: '「臨場心算比我的提詞機還要穩定！準備迎接更緊湊的考驗吧！」',
  },
  {
    id: 'boss_kotone',
    stageNumber: 7,
    unlockRequirementBossId: 'boss_anchor',
    name: '白鳥琴音',
    title: '學生會長',
    city: '第七考場 · 頂樓會長室',
    questionTimeMs: getStageQuestionTimeMs(7),
    stageMechanicLabel: '12 秒考堂 · 邏輯應用',
    catchphrase: '第 7 關每題 12 秒，節奏逐漸緊湊。輸給學生會長的話，可是要在頂樓接受小小懲罰的喔♪',
    spankedTaunt: '呵呵，小屁股上次才剛在會長室被打過呢，看你紅著臉站在門口的模樣，真是惹人憐愛又好笑♪',
    ultimateSpankedTaunt: '唉呀～被本會長終極打屁股 8 下還不夠羞恥，居然又自己送上門來了嗎？今天的手掌可不會比較輕喔♪',
    punishLine: '「在 12 秒考驗下還是露出破綻了呢？乖乖站好，啪～讓本會長細細確認一下你小屁股的手感吧♪」',
    trapMockLine: '白鳥會長搖著扇子輕笑：「這道題其實藏著很單純的小技巧，竟然看漏眼了，真是令人失望呢。聽好正解：」',
    clearLine: '「你的實力確實配得上學生會認可，下一個挑戰就在前方。」',
  },
  {
    id: 'boss_queen',
    stageNumber: 8,
    unlockRequirementBossId: 'boss_kotone',
    name: '伊莉絲',
    title: '競賽冠軍女王',
    city: '第八考場 · 榮耀殿堂',
    questionTimeMs: getStageQuestionTimeMs(8),
    stageMechanicLabel: '12 秒試煉 · 榮耀殿堂',
    catchphrase: '第 8 關每題 12 秒！想挑戰衛冕冠軍，就保持冷靜吧，失敗會有小小懲罰喔！',
    spankedTaunt: '曾在本宮面前趴下被打屁股的挑戰者呀，竟然還敢抬頭再戰？希望這次小屁股能爭氣點囉！',
    ultimateSpankedTaunt: '哼哼，那場令全殿堂難忘的終極打屁股懲罰，你還記著嗎？再次踏入此地，可是要冒著重演羞辱的風險呢！',
    punishLine: '「在榮耀殿堂倒下了嗎？在眾人面前乖乖趴好，接受這份羞恥的懲罰吧！」',
    trapMockLine: '冠軍女王俯視並嘲弄道：「這道小陷阱或基礎觀念題你竟然還答錯？這點考驗都看不破嗎：」',
    clearLine: '「真是出色⋯⋯竟能通過榮耀殿堂考驗，但真正的星象與實驗室試煉才剛開始！」',
  },
  {
    id: 'boss_luna',
    stageNumber: 9,
    unlockRequirementBossId: 'boss_queen',
    name: '月見露娜',
    title: '天文社社長',
    city: '第九考場 · 星空觀測台',
    questionTimeMs: getStageQuestionTimeMs(9),
    stageMechanicLabel: '11 秒進階 · 星象深度算術',
    catchphrase: '第 9 關每題 11 秒，可別輕敵被天文社社長的速算追上囉，輸了會有小小懲罰喔～♪',
    spankedTaunt: '星星跟我說，你上次在觀測台被打紅的小屁股才剛消下去呢～今天要不要再來占卜一次會不會臉紅呀？♪',
    ultimateSpankedTaunt: '哇喔，星圖裡特別標記著你被終極打屁股 8 下的紀錄喔！我都忍不住期待這次你會不會又害羞到求饒呢♪',
    punishLine: '「星象早就算出你這題會算錯了♪ 乖乖趴在觀測台上，啪～讓本社長輕輕拍紅你的小屁股吧！」',
    trapMockLine: '露娜指著星盤咯咯笑著調侃：「明明是考驗反應的小小陷阱題，竟然慌成這樣呀？看清楚算式吧：」',
    clearLine: '「在繁星般的試煉題海中依然游刃有餘⋯⋯接下來去實驗室找麗奈吧！」',
  },
  {
    id: 'boss_reina',
    stageNumber: 10,
    unlockRequirementBossId: 'boss_luna',
    name: '藤堂麗奈',
    title: '數理研究員',
    city: '第十考場 · 頂尖數理實驗室',
    questionTimeMs: getStageQuestionTimeMs(10),
    stageMechanicLabel: '11 秒精密測試 · 數理實驗室',
    catchphrase: '歡迎來到第 10 關！計時 11 秒，全力測試你的穩定度，失敗會有小小懲罰喔！',
    spankedTaunt: '報告顯示你上次在實驗室被打屁股的羞紅反應相當明顯喔。今天再回來接受複檢，沒問題吧？',
    ultimateSpankedTaunt: '珍貴的終極打屁股實驗數據就記錄在這裡呢！你可是 8 掌全收的受試者，還敢再挑戰一次嗎？',
    punishLine: '「實驗數據證實抗壓度不足喔！啪～就在實驗室記錄一下你臉紅發燙的小屁股手感吧！」',
    trapMockLine: '麗奈推了推護目鏡調侃：「對照組測試結果出爐：這道小陷阱題竟然真的踩雷了呢！來確認一下算式：」',
    clearLine: '「驚人的演算精準度⋯⋯你有資格挑戰最後的「隨機鏡像終極試煉」！」',
  },
  {
    id: 'boss_mirror',
    stageNumber: 11,
    unlockRequirementBossId: 'boss_reina',
    name: '鏡像隨機關主',
    title: '未知幻影終極關主',
    city: '最終考場 · 鏡像數理秘境',
    questionTimeMs: getStageQuestionTimeMs(11),
    stageMechanicLabel: '10 秒魔王關 · 隨機關主登場',
    isRandomMirrorStage: true,
    catchphrase: '踏入第 11 關魔王鏡像考場！每題黃金 10 秒，將隨機召喚前十位關主之一親自迎戰，失敗同樣會有小小懲罰喔！',
    spankedTaunt: '鏡像記錄著你曾在這裡被打過屁股的窘樣呢～今天會由哪位關主再次拍響你的小屁股呢？',
    ultimateSpankedTaunt: '鏡面裡至今還映照著你在終極秘境連吃 8 掌終極打屁股的模樣呢！還敢再推開這扇門嗎？',
    punishLine: '「鏡像關主的突襲測驗宣告失敗！無論面對哪位對手，算錯題目都要害羞地把小屁股交出來受罰囉！」',
    trapMockLine: '鏡像關主笑著調侃：「在終極秘境裡連這道考題也失手啦？趕緊看清楚正確解法吧：」',
    clearLine: '「不可思議的數學王者！你已經制霸全 11 關與隨機鏡像終極考場！」',
  },
];

export function getBossLobbyTaunt(
  boss: BossProfile,
  stats?: BossRecordStats,
  defaultCatchphrase?: string,
): { text: string; variant: 'DEFAULT' | 'SPANKED' | 'ULTIMATE'; badgeLabel: string | null } {
  const spankedCount = Math.max(0, stats?.spankedByBoss ?? 0);
  const ultimateCount = Math.max(0, stats?.ultimateSpankedByBoss ?? 0);
  if (ultimateCount > 0 && boss.ultimateSpankedTaunt) {
    return {
      text: boss.ultimateSpankedTaunt,
      variant: 'ULTIMATE',
      badgeLabel: `曾被終極打屁股 ${ultimateCount} 次`,
    };
  }
  if (spankedCount > 0 && boss.spankedTaunt) {
    return {
      text: boss.spankedTaunt,
      variant: 'SPANKED',
      badgeLabel: `曾被打屁股 ${spankedCount} 次`,
    };
  }
  return {
    text: defaultCatchphrase || boss.catchphrase,
    variant: 'DEFAULT',
    badgeLabel: null,
  };
}

export const GALLERY_BOSS_PROFILES: BossProfile[] = BOSS_PROFILES.filter(
  (b) => !b.isRandomMirrorStage,
);

export function resolveMirrorBossForMatch(
  stageBoss: BossProfile,
  rng: () => number = createTimeSeededRng({ stageNumber: stageBoss.stageNumber, bossId: stageBoss.id }),
): BossProfile {
  if (!stageBoss.isRandomMirrorStage || GALLERY_BOSS_PROFILES.length === 0) {
    return stageBoss;
  }
  const picked =
    GALLERY_BOSS_PROFILES[Math.floor(rng() * GALLERY_BOSS_PROFILES.length)] ??
    GALLERY_BOSS_PROFILES[0];
  return {
    ...stageBoss,
    appearanceBossId: picked.id,
    name: `鏡像 · ${picked.name}`,
    title: `隨機鏡像監考（${picked.title}）`,
    catchphrase: `【隨機鏡像召喚】我是「${picked.name}」！第 11 關魔王考場每題 10 秒，接招吧！`,
    punishLine: picked.punishLine,
    trapMockLine: picked.trapMockLine,
    clearLine: `「連隨機鏡像考官「${picked.name}」的終極試煉都完美突破，真正制霸全關卡了！」`,
  };
}

export function getDefaultCharacterTexts(characterId: string): CharacterDefaultTexts {
  const boss = BOSS_PROFILES.find((b) => b.id === characterId);
  if (boss) {
    return {
      catchphrase: boss.catchphrase,
      winTaunt: boss.punishLine,
      lossTaunt: boss.clearLine,
    };
  }
  return (
    DEFAULT_PROTAGONIST_TEXTS[characterId] ?? {
      catchphrase: '準備好迎戰國小數學全關卡挑戰了嗎？',
      winTaunt: '「順利通過這一關啦！」',
      lossTaunt: '「被打屁股了⋯⋯先換其他主角繼續闖關吧！」',
    }
  );
}

const SHORT_BOSS_BATTLE_LINES: Record<string, string> = {
  boss_mai: '「失敗會有小小懲罰喔♪」',
  boss_student: '「答錯要罰小屁股喔！」',
  boss_saori: '「別看錯，會有小懲罰喔。」',
  boss_teacher: '「失誤就上台領罰囉！」',
  boss_mio: '「失敗的話就拍小屁股囉♪」',
  boss_anchor: '「失敗會有小小懲罰喔！」',
  boss_kotone: '「答錯就拍拍小屁股吧♪」',
  boss_queen: '「專心算好，失誤受罰喔！」',
  boss_luna: '「失敗有小小懲罰喔♪」',
  boss_reina: '「算錯要測小屁股手感囉。」',
  boss_mirror: '「失敗會有小小懲罰喔！」',
};

export function getShortBossBattleComment(
  bossId: string,
  phase: 'COUNTDOWN' | 'QUESTION' | 'REVEAL',
  isTrapWarning?: boolean,
): string {
  if (phase === 'COUNTDOWN') return '「測驗準備開始！」';
  if (phase === 'REVEAL') return '「看看這題解法吧。」';
  if (isTrapWarning) return '「紅框題，別按錯囉！」';
  return SHORT_BOSS_BATTLE_LINES[bossId] ?? '「專心算好這題吧！」';
}

/**
 * Explanation tone formatter:
 * - Normal questions: purely objective, clear arithmetic explanation.
 * - Trap warning questions on wrong/timeout ONLY: prepend teacher mocking/teasing intro.
 */
export function formatQuestionExplanation(
  question: Pick<TriviaQuestion, 'explanation' | 'isTrapWarning'>,
  isWrongOrTimeout: boolean,
  boss?: Pick<BossProfile, 'trapMockLine'> | null,
): string {
  if (!isWrongOrTimeout || !question.isTrapWarning) {
    return question.explanation;
  }
  const opener =
    boss?.trapMockLine?.trim() ||
    '對方笑著調侃：「這道題怎麼還是不小心踩中了呢？來看看正確算法吧：」';
  return `${opener}\n${question.explanation}`;
}

export function getRolePunishPresets(
  opponentId?: string,
  _isOpponentPunisher: boolean = true,
): string[] {
  switch (opponentId) {
    case 'boss_mai':
      return [
        '「啪～基礎計算還敢粗心大意，把小屁股拍得紅撲撲的看你有多害羞！」',
        '「加減乘除順序又算錯了吧？乖乖翹高，再細細確認一下小屁股的手感！」',
        '「啪～大家可都在看著喔，這記拍打小屁股是不是讓你丟臉到抬不起頭了呢？」',
        '「最後一掌輕輕揉開～連臉頰都害羞得發燙了吧♪」',
      ];
    case 'boss_student':
      return [
        '「啪～在安靜的圖書館被罰拍小屁股，是不是羞得恨不得鑽進書堆裡呀？」',
        '「在圖書館答輸助教，就得乖乖露出一點內褲邊緣領受錯題訂正的小懲罰！」',
        '「自習時間還沒結束呢，啪～這記手掌慢悠悠落下，確認你記住算式與這份羞恥感了嗎？」',
        '「最後一掌輕撫收尾，小屁股熱熱的提醒你下次計算紙要寫整齊喔！」',
      ];
    case 'boss_saori':
      return [
        '「啪～老師會用溫柔的節奏，一下一下隔著內褲把你的小屁股拍得羞紅喔。」',
        '「看題目要一字一句讀清楚呢，啪～像這樣被老師當成小孩般輕拍是不是很丟臉？」',
        '「愛心歸零太可惜了，站好繼續承受老師慢悠悠確認小屁股手感的羞羞懲罰吧。」',
        '「最後這掌隔著內褲輕輕貼住小屁股收尾，臉紅透的樣子真是可愛呢♪」',
      ];
    case 'boss_teacher':
      return [
        '「三角形面積忘記除以 2 可是大失誤，啪～上講台當著全班把小屁股翹好！」',
        '「周長和面積又搞混了對吧？再啪～一下，讓大家的視線都盯著你紅通通的小屁股！」',
        '「隨堂測驗不及格真丟臉，老師親自隔著內褲輕拍你的小屁股執行特別懲罰！」',
        '「最後一記掌心貼著小屁股確認手感，下次幾何題記得多畫圖喔！」',
      ];
    case 'boss_mio':
      return [
        '「啪～實況主親手送上公開羞恥的小屁股懲罰！彈幕全在笑你囉♪」',
        '「心算手速跟不上對吧？啪～這記貼著內褲拍打的手感真讓人停不下來！」',
        '「鏡頭剛好特寫到你羞紅的小屁股和內褲邊緣，下次計算可別再卡頓囉！」',
        '「GG 收工！啪～這最後一掌把你害羞到耳根通紅的表情全錄進實況精華啦！」',
      ];
    case 'boss_anchor':
      return [
        '「啪～全國觀眾正在見證這記頭條等級的公開小屁股懲罰！」',
        '「10 秒倒數好緊張對吧？主播親手輕拍小屁股，把你丟臉的模樣播送出去囉♪」',
        '「啪～提詞機也寫著答錯要公開處罰，隔著內褲被拍打的手感怎麼樣呀？」',
        '「新聞播報最後再輕輕拍一下收尾，小屁股害羞發燙的模樣就交給下位隊友接棒吧！」',
      ];
    case 'boss_kotone':
      return [
        '「啪～9 秒都撐不住嗎？在頂樓講堂這樣翹起小屁股受罰可真難為情呢♪」',
        '「在資優講堂出錯實在太丟臉了，啪～這掌讓你好好記住這份羞恥感。」',
        '「手掌貼在小屁股上的手感剛剛好，連內褲的輪廓都被本小姐看得一清二楚了呢。」',
        '「最後這記輕撫落款收尾，隔著內褲也能感受到你羞得發顫吧？」',
      ];
    case 'boss_queen':
      return [
        '「啪～在數學殿堂落敗，就乖乖當眾翹起小屁股領受這份羞辱吧！」',
        '「連這題都算錯真是丟臉，啪～這記慢悠悠的拍打就是殿堂的特別羞恥紀錄！」',
        '「數學女王面前無人能掩飾失誤，連同小屁股與內褲被看光的羞恥感一起收下吧！」',
        '「最後一掌貼著紅撲撲的小屁股收尾，調整好害羞的心情再帶著夥伴回來吧！」',
      ];
    case 'boss_luna':
      return [
        '「啪～星象早已揭示你的失誤！趴在觀測台上露出的小屁股好害羞喔♪」',
        '「題目還沒難倒你卻先慌了手腳，啪～隔著內褲確認小屁股的手感囉♪」',
        '「觀測儀可沒辦法遮住你發紅的臉喔，乖乖再承受這一掌羞羞的輕拍！」',
        '「最後一掌順應星軌輕輕落下，去看看剛剛讓你出糗的算術詳解吧♪」',
      ];
    case 'boss_reina':
      return [
        '「啪～實驗紀錄寫入：受試者計算失誤，開始觀察小屁股受罰時的害羞反應！」',
        '「這記貼在小屁股上的手感與臉紅升溫數據，就是最誠實的羞恥樣本喔♪」',
        '「精確算式可容不下一點誤差，啪～再補上一記隔著內褲的近距離手感紀錄！」',
        '「實驗階段結束！先擦擦害羞的眼淚，再看詳解換下一位受試者吧！」',
      ];
    default:
      return [
        '「啪～」手掌落下輕拍在小屁股上，整個人瞬間害羞到臉紅！',
        '確認了一下手感後又「啪～」地拍了一下，真夠丟臉的！',
        '掌心隔著內褲輕輕落下，小屁股紅撲撲的樣子好害羞！',
        '最後一掌「啪～」地落定，快去看看剛剛讓自己出糗的錯題詳解吧！',
      ];
  }
}

const CSPRNG_BUFFER_SIZE = 256;
const csprngBuffer = new Uint32Array(CSPRNG_BUFFER_SIZE);
let csprngCursor = CSPRNG_BUFFER_SIZE;
let fallbackEntropyState = 0x9e3779b9;

function nextTrueRandomUint32(): number {
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    if (csprngCursor >= CSPRNG_BUFFER_SIZE) {
      cryptoObj.getRandomValues(csprngBuffer);
      csprngCursor = 0;
    }
    return csprngBuffer[csprngCursor++] >>> 0;
  }

  // Fallback only if Web Crypto is unavailable
  const now = Date.now() >>> 0;
  const perf =
    typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? Math.floor(performance.now() * 1000) >>> 0
      : 0;
  const mathPart = Math.floor(Math.random() * 0x100000000) >>> 0;
  fallbackEntropyState = (Math.imul(fallbackEntropyState ^ now ^ perf, 0x85ebca6b) + 0x6d2b79f5) >>> 0;
  return (fallbackEntropyState ^ mathPart) >>> 0;
}

/**
 * True uniform 53-bit floating point random number in [0, 1) backed by crypto.getRandomValues.
 */
function trueRandomFloat(): number {
  const hi = nextTrueRandomUint32() >>> 5; // 27 bits
  const lo = nextTrueRandomUint32() >>> 6; // 26 bits
  return (hi * 67108864 + lo) / 9007199254740992;
}

/**
 * Unbiased uniform integer in [0, maxExclusive - 1] using rejection sampling (eliminates modulo bias).
 */
function randomInt(maxExclusive: number, rng?: () => number): number {
  if (!Number.isFinite(maxExclusive) || maxExclusive <= 1) return 0;
  const bound = Math.floor(maxExclusive);
  const useDefaultCsprng = !rng || rng === trueRandomFloat;

  if (bound <= 0x100000000) {
    const limit = Math.floor(0x100000000 / bound) * bound;
    while (true) {
      const candidate = useDefaultCsprng
        ? nextTrueRandomUint32()
        : Math.floor(rng!() * 0x100000000) >>> 0;
      if (candidate < limit) {
        return candidate % bound;
      }
    }
  }

  return Math.min(bound - 1, Math.floor((useDefaultCsprng ? trueRandomFloat() : rng!()) * bound));
}

export interface MultiParamSeedContext {
  stageNumber?: number;
  bossId?: string;
  protagonistId?: string;
  cooldownCount?: number;
  seedHint?: number;
}

/**
 * Returns a true-random generator backed by Web Crypto CSPRNG (every call reads fresh entropy).
 * Parameter kept optional for backward compatibility with callers.
 */
export function createTimeSeededRng(_seedHintOrContext?: number | MultiParamSeedContext): () => number {
  return trueRandomFloat;
}

export function shuffleArray<T>(
  items: readonly T[],
  rng: () => number = createTimeSeededRng(),
): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randomInt(i + 1, rng);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const COMBINED_RAW_BANK: MathQuestionSeed[] = [
  ...MATH_QUESTIONS_PART_A,
  ...MATH_QUESTIONS_PART_B,
  ...MATH_QUESTIONS_PART_C,
];

export const TRIVIA_BANK: TriviaQuestion[] = COMBINED_RAW_BANK.map((q, idx) => {
  const targetIndex = idx % 4;
  if (q.correctIndex === targetIndex) return q;
  const rotated: [string, string, string, string] = [...q.options] as [
    string,
    string,
    string,
    string,
  ];
  const prevAtTarget = rotated[targetIndex];
  rotated[targetIndex] = rotated[q.correctIndex];
  rotated[q.correctIndex] = prevAtTarget;
  return {
    ...q,
    options: rotated,
    correctIndex: targetIndex,
  };
});

export const TRIVIA_BY_ID = new Map<string, TriviaQuestion>(TRIVIA_BANK.map((q) => [q.id, q]));

function shuffleQuestionOptionsWithMeta(
  q: TriviaQuestion,
  rng: () => number = createTimeSeededRng(),
): { question: TriviaQuestion; orderIndices: [number, number, number, number] } {
  const indices = shuffleArray([0, 1, 2, 3], rng) as [number, number, number, number];
  const nextOptions: [string, string, string, string] = [
    q.options[indices[0]],
    q.options[indices[1]],
    q.options[indices[2]],
    q.options[indices[3]],
  ];
  const nextCorrectIndex = indices.indexOf(q.correctIndex);
  return {
    question: {
      ...q,
      options: nextOptions,
      correctIndex: nextCorrectIndex,
    },
    orderIndices: indices,
  };
}

/**
 * Reconstructs a TriviaQuestion deterministically from synced room data
 * (`questionIds[i]` + `questionOrders[i]`, e.g. `"2,0,3,1|T"` / `"2,0,3,1|G"` / `"2,0,3,1"`).
 */
export function buildTriviaQuestionFromSync(
  questionId: string,
  orderSpec: string,
): TriviaQuestion | null {
  const base = TRIVIA_BY_ID.get(questionId);
  if (!base) return null;
  const [permPart, tagPart] = orderSpec.split('|');
  const rawIdx = permPart.split(',').map((s) => Number(s));
  const validPerm =
    rawIdx.length === 4 &&
    [0, 1, 2, 3].every((n) => rawIdx.includes(n))
      ? (rawIdx as [number, number, number, number])
      : ([0, 1, 2, 3] as [number, number, number, number]);

  const nextOptions: [string, string, string, string] = [
    base.options[validPerm[0]],
    base.options[validPerm[1]],
    base.options[validPerm[2]],
    base.options[validPerm[3]],
  ];
  const nextCorrectIndex = validPerm.indexOf(base.correctIndex);
  return {
    ...base,
    options: nextOptions,
    correctIndex: nextCorrectIndex,
    isTrapWarning: tagPart === 'T',
    isGiveaway: tagPart === 'G',
  };
}

export function encodeQuestionOrderSpec(
  orderIndices: [number, number, number, number],
  isTrapWarning?: boolean,
  isGiveaway?: boolean,
): string {
  const perm = orderIndices.join(',');
  if (isTrapWarning) return `${perm}|T`;
  if (isGiveaway) return `${perm}|G`;
  return perm;
}

export function createShuffledQuestionDeck(
  seedOrContext?: number | MultiParamSeedContext,
): string[] {
  const rng = createTimeSeededRng(seedOrContext);
  return shuffleArray(
    TRIVIA_BANK.map((q) => q.id),
    rng,
  );
}

const RECENT_QUESTION_COOLDOWN = 60;

/**
 * Stage-based difficulty probability weights for standard (non-trap, non-giveaway) questions.
 * Smooth ramp so Stage 11 (魔王關) matches the former Stage 6 difficulty.
 */
export function getStageDifficultyWeights(stageNumber: number): Record<QuestionDifficulty, number> {
  if (stageNumber <= 2) return { EASY: 0.75, MEDIUM: 0.2, HARD: 0.05 };
  if (stageNumber <= 4) return { EASY: 0.6, MEDIUM: 0.3, HARD: 0.1 };
  if (stageNumber <= 6) return { EASY: 0.48, MEDIUM: 0.37, HARD: 0.15 };
  if (stageNumber <= 8) return { EASY: 0.38, MEDIUM: 0.42, HARD: 0.2 };
  if (stageNumber <= 10) return { EASY: 0.28, MEDIUM: 0.44, HARD: 0.28 };
  return { EASY: 0.2, MEDIUM: 0.45, HARD: 0.35 };
}

export function getStageTrapAndGiveawayQuota(_stageNumber: number): {
  minTrapQuota: number;
} {
  // Guarantee at least 5 shame/spank (pink-border special) questions per 10; remaining slots roll probabilistically.
  return { minTrapQuota: 5 };
}

function sampleTargetDifficulty(
  weights: Record<QuestionDifficulty, number>,
  rng: () => number,
): QuestionDifficulty {
  const r = rng();
  if (r < weights.EASY) return 'EASY';
  if (r < weights.EASY + weights.MEDIUM) return 'MEDIUM';
  return 'HARD';
}

/**
 * True-Random Unbiased + Silent Stage-Weighted Question Selection:
 * 1. Every stage guarantees at least 3 trap warning questions (`isTrapWarning`) drawn uniformly
 *    at random from `isTrapCandidate` across ALL grades (1-6).
 * 2. All remaining slots (7 of 10) are decided probabilistically with CSPRNG sampling:
 *    - Probabilistic chance to roll extra red-border trap questions,
 *    - Probabilistic chance to roll giveaway / easy questions (`isGiveawayCandidate`),
 *    - Otherwise draw standard questions silently weighted by `getStageDifficultyWeights(stageNumber)`
 *      and uniformly sampled among all eligible candidates in the deck.
 */
export function pickFairMatchQuestions(
  deckIds: readonly string[],
  count: number = GAME_CONFIG.QUESTIONS_PER_MATCH,
  seedHintOrContext?: number | MultiParamSeedContext,
  recentIds: readonly string[] = [],
): {
  questions: TriviaQuestion[];
  questionOrders: string[];
  nextDeck: string[];
  nextRecentIds: string[];
} {
  const contextObj: MultiParamSeedContext =
    typeof seedHintOrContext === 'object' && seedHintOrContext !== null
      ? { ...seedHintOrContext, cooldownCount: recentIds.length }
      : { seedHint: seedHintOrContext, cooldownCount: recentIds.length };

  const rng = createTimeSeededRng(contextObj);
  const stageNum = Math.max(1, contextObj.stageNumber ?? 1);
  const validRecent = recentIds
    .filter((id) => TRIVIA_BY_ID.has(id))
    .slice(-RECENT_QUESTION_COOLDOWN);
  const cooldownSet = new Set<string>(validRecent);

  const seenInDeck = new Set<string>();
  const validDeck: string[] = [];
  for (const id of deckIds) {
    if (TRIVIA_BY_ID.has(id) && !seenInDeck.has(id)) {
      seenInDeck.add(id);
      validDeck.push(id);
    }
  }

  let workingDeck =
    validDeck.length > 0
      ? shuffleArray(validDeck, rng)
      : createShuffledQuestionDeck(contextObj);

  const chosenIds = new Set<string>();
  const categoryCountInMatch = new Map<TriviaCategory, number>();

  const pullOneFromPool = (
    predicate: (q: TriviaQuestion) => boolean,
    preferNoCooldown: boolean,
    maxPerCat: number,
  ): TriviaQuestion | null => {
    const pickRandomInDeck = (deck: string[], honorCd: boolean, capCat: number): TriviaQuestion | null => {
      const candidates: TriviaQuestion[] = [];
      for (let i = 0; i < deck.length; i++) {
        const id = deck[i];
        if (chosenIds.has(id)) continue;
        if (honorCd && cooldownSet.has(id)) continue;
        const q = TRIVIA_BY_ID.get(id);
        if (!q || !predicate(q)) continue;
        if ((categoryCountInMatch.get(q.category) ?? 0) >= capCat) continue;
        candidates.push(q);
      }
      if (candidates.length === 0) return null;
      return candidates[randomInt(candidates.length, rng)];
    };

    let found = pickRandomInDeck(workingDeck, preferNoCooldown, maxPerCat);
    if (!found && preferNoCooldown) {
      found = pickRandomInDeck(workingDeck, false, maxPerCat);
    }
    if (!found) {
      found = pickRandomInDeck(workingDeck, false, count);
    }
    if (!found) {
      // Refill from full bank shuffled uniformly so trap/giveaway or weighted items never starve
      const backupDeck = createShuffledQuestionDeck(contextObj);
      found =
        pickRandomInDeck(backupDeck, true, maxPerCat) ??
        pickRandomInDeck(backupDeck, false, count);
      if (workingDeck.length === 0) {
        workingDeck = backupDeck;
      }
    }

    if (found) {
      chosenIds.add(found.id);
      categoryCountInMatch.set(found.category, (categoryCountInMatch.get(found.category) ?? 0) + 1);
      workingDeck = workingDeck.filter((id) => id !== found!.id);
    }
    return found;
  };

  const { minTrapQuota } = getStageTrapAndGiveawayQuota(stageNum);
  const safeMinTraps = Math.min(minTrapQuota, Math.max(0, count));
  const remainingSlots = Math.max(0, count - safeMinTraps);

  // 1. Guaranteed minimum of 5 Trap/Shame Questions per stage (cross-grade overly-simple & little traps)
  const trapItems: TriviaQuestion[] = [];
  for (let i = 0; i < safeMinTraps; i++) {
    const picked =
      pullOneFromPool((q) => Boolean(q.isTrapCandidate), true, 5) ??
      pullOneFromPool((q) => q.difficulty === 'EASY', true, 6);
    if (picked) {
      trapItems.push({ ...picked, isTrapWarning: true, isGiveaway: false });
    }
  }

  // 2. Remaining slots decided probabilistically: strongly favor shame/spank questions, with some giveaways & standard HP questions
  const weights = getStageDifficultyWeights(stageNum);
  const nonTrapItems: TriviaQuestion[] = [];

  for (let i = 0; i < remainingSlots; i++) {
    const roll = rng();
    if (roll < 0.56) {
      // Probabilistic additional special (shame / spanking attack) question
      const picked =
        pullOneFromPool((q) => Boolean(q.isTrapCandidate), true, 6) ??
        pullOneFromPool((q) => q.difficulty === 'EASY', true, 6);
      if (picked) {
        trapItems.push({ ...picked, isTrapWarning: true, isGiveaway: false });
        continue;
      }
    } else if (roll < 0.68) {
      // Probabilistic giveaway / easy question
      const picked =
        pullOneFromPool((q) => Boolean(q.isGiveawayCandidate), true, 3) ??
        pullOneFromPool((q) => q.difficulty === 'EASY', true, 4);
      if (picked) {
        nonTrapItems.push({ ...picked, isTrapWarning: false, isGiveaway: true });
        continue;
      }
    }

    const targetDiff = sampleTargetDifficulty(weights, rng);
    const picked =
      pullOneFromPool((q) => q.difficulty === targetDiff, true, 4) ??
      pullOneFromPool(() => true, true, 5) ??
      pullOneFromPool(() => true, false, count);
    if (picked) {
      nonTrapItems.push({ ...picked, isTrapWarning: false, isGiveaway: false });
    }
  }

  if (workingDeck.length === 0) {
    workingDeck = createShuffledQuestionDeck(contextObj);
  }

  // Keep Q1 non-trap whenever available; mix remaining non-traps & all traps randomly across Q2..Q10
  const nonTrapMixed = shuffleArray(nonTrapItems, rng);
  const trapMixed = shuffleArray(trapItems, rng);
  const slots: TriviaQuestion[] = [];
  if (nonTrapMixed.length > 0) {
    slots.push(nonTrapMixed[0]);
    slots.push(...shuffleArray([...nonTrapMixed.slice(1), ...trapMixed], rng));
  } else {
    slots.push(...trapMixed);
  }

  const finalQuestions: TriviaQuestion[] = [];
  const questionOrders: string[] = [];
  for (const q of slots) {
    const { question, orderIndices } = shuffleQuestionOptionsWithMeta(q, rng);
    finalQuestions.push(question);
    questionOrders.push(encodeQuestionOrderSpec(orderIndices, q.isTrapWarning, q.isGiveaway));
  }

  const nextRecentIds = [
    ...validRecent,
    ...finalQuestions.map((q) => q.id),
  ].slice(-RECENT_QUESTION_COOLDOWN);

  return {
    questions: finalQuestions,
    questionOrders,
    nextDeck: workingDeck,
    nextRecentIds,
  };
}
