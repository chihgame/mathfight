import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
  type QuerySnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  BOSS_PROFILES,
  buildTriviaQuestionFromSync,
  createShuffledQuestionDeck,
  GAME_CONFIG,
  getCharacterDuelStats,
  getDuelDefeatInfo,
  getProtagonistAbility,
  getProtagonistQuestionDurationMs,
  pickFairMatchQuestions,
  resolveDuelRound,
  type BossRecordStats,
  type ProtagonistPunishStatus,
  type TriviaQuestion,
} from '../shared/gameData';
import { getProtagonistById } from '../clientAssets';
import {
  computeAggregateStats,
  computeHighestUnlockedStage,
  emptyAggregateStatsTotals,
  mergeBossStatsMaps,
  mergeMatchHistories,
  type AggregateStatsTotals,
  type PlayerAccountRecord,
  type SheetMatchRecord,
} from './googleSheetsSync';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo: Array<{ providerId?: string | null; email?: string | null }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: getMultiplayerSessionUid(),
      email: null,
      emailVerified: null,
      isAnonymous: true,
      tenantId: null,
      providerInfo: [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const configuredDatabaseId = firebaseConfig.firestoreDatabaseId?.trim();
export const db =
  configuredDatabaseId && configuredDatabaseId !== '(default)'
    ? getFirestore(app, configuredDatabaseId)
    : getFirestore(app);

let connectionChecked = false;
export async function testFirestoreConnection(): Promise<boolean> {
  if (connectionChecked) return true;
  connectionChecked = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (client is offline).');
    }
    return false;
  }
}

// Run startup connectivity check
void testFirestoreConnection();

const SESSION_UID_STORAGE_KEY = 'math_quiz_mp_session_uid';
const WAITING_ROOM_STORAGE_KEY = 'math_quiz_mp_waiting_room_code';
export const WAITING_ROOM_MAX_AGE_MS = 5 * 60 * 1000;
export const WAITING_ROOM_PRESENCE_GRACE_MS = 20_000;
export const WAITING_ROOM_PRESENCE_STALE_MS = 65_000;

export function getSavedWaitingRoomCode(): string | null {
  if (typeof window === 'undefined') return null;
  const code = window.sessionStorage.getItem(WAITING_ROOM_STORAGE_KEY);
  return code && /^[A-Z0-9]{4,8}$/.test(code) ? code : null;
}

export function saveWaitingRoomCode(roomCode: string | null): void {
  if (typeof window === 'undefined') return;
  if (!roomCode) {
    window.sessionStorage.removeItem(WAITING_ROOM_STORAGE_KEY);
  } else {
    window.sessionStorage.setItem(WAITING_ROOM_STORAGE_KEY, roomCode.trim().toUpperCase());
  }
}

export function getMultiplayerSessionUid(): string {
  if (typeof window === 'undefined') return 'mp_server_fallback_001';
  const existing = window.sessionStorage.getItem(SESSION_UID_STORAGE_KEY);
  if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
    return existing;
  }
  const randomPart =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 20)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  const generated = `mp_${randomPart}`.slice(0, 48);
  window.sessionStorage.setItem(SESSION_UID_STORAGE_KEY, generated);
  return generated;
}

export function normalizeAccountKey(rawAccountName: string): string {
  const clean = rawAccountName.trim().toLowerCase();
  if (!clean) return '';
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < clean.length; i++) {
    const c = clean.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i * 31;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `acct_${part1}${part2}`;
}

export type PresenceStatus = 'LOBBY' | 'MATCHING' | 'IN_MATCH';

export interface MultiplayerPresence {
  uid: string;
  accountKey?: string;
  displayName: string;
  protagonistId: string;
  status: PresenceStatus;
  updatedAtMs: number;
}

export type RoomPhase =
  | 'WAITING'
  | 'COUNTDOWN'
  | 'QUESTION'
  | 'REVEAL'
  | 'PUNISHMENT'
  | 'LINEUP_PUNISH'
  | 'SUMMARY';

export type MatchEndReason =
  | ''
  | 'HEARTS_DEPLETED'
  | 'HP_DEPLETED'
  | 'SHAME_DEPLETED'
  | 'COMPLETED_TIE'
  | 'COMPLETED_SCORE'
  | 'FORFEIT';

export type UltimateDefeatReason =
  | ''
  | 'EARLY_DEFEAT'
  | 'TRAP_DEFEAT'
  | 'HP_ZERO'
  | 'SHAME_ZERO'
  | 'BOTH_CLEAR_TIE'
  | 'SCORE_TIEBREAK';

export interface MultiplayerPlayerSlot {
  name: string;
  socialHandle: string;
  protagonistId: string;
  hearts: number;
  hp: number;
  shame: number;
  inSpankState: boolean;
  score: number;
  correctCount: number;
  streak: number;
  maxStreak: number;
  answeredIndex: number; // -1: pending, -2: timed out, 0..3: chosen option
  answeredAtMs: number; // remainingMs saved upon answering (>= 0)
  questionDurationMs: number; // per-player timer duration on current question
  activeSkillUsed: boolean;
  shieldUsed: boolean;
  healUsed: boolean;
  scoreMultiplier: number; // 1 or 2
  lastScoreDelta: number;
  lastHpDelta: number;
  lastShameDelta: number;
  lastAttackEffect: string;
  lastEnteredSpank: boolean;
  lastRecoveredSpank: boolean;
  lastOutcomeTag: string;
}

export interface MultiplayerSettlement {
  targetPunishHits: number;
  loserHeartsRemaining: number;
  winnerHeartsRemaining: number;
  loserCorrectCount: number;
  winnerCorrectCount: number;
  failedQuestionIndex: number;
  isTrapFailure: boolean;
  isEarlyFailure: boolean;
  isUltimateDefeat: boolean;
  ultimateReason: UltimateDefeatReason;
}

export interface MultiplayerRoom {
  code: string;
  isPublic: boolean;
  baseQuestionTimeMs: 8000 | 10000 | 12000;
  difficultyStage: number;
  phase: RoomPhase;
  roundNumber: number;
  hostUid: string;
  guestUid: string;
  hostAccountKey: string;
  guestAccountKey: string;
  host: MultiplayerPlayerSlot;
  guest: MultiplayerPlayerSlot;
  questionIds: string[];
  questionOrders: string[];
  questionIndex: number;
  questionStartedAtMs: number;
  revealCorrectIndex: number;
  lastRoundHeadline: string;
  winnerUid: string;
  loserUid: string;
  endReason: MatchEndReason;
  settlement: MultiplayerSettlement;
  punishHits: number;
  punishLog: string[];
  loserAllDefeated: boolean;
  lineupHits: number;
  lineupMessage: string;
  rematchRoomCode: string;
  createdAtMs?: number;
}

export interface MultiplayerPreset {
  id: 'BASIC_12S' | 'FAST_10S' | 'EXTREME_8S';
  label: string;
  baseQuestionTimeMs: 8000 | 10000 | 12000;
  difficultyStage: number;
}

export const MULTIPLAYER_PRESETS: MultiplayerPreset[] = [
  {
    id: 'BASIC_12S',
    label: '12 秒一題',
    baseQuestionTimeMs: 12000,
    difficultyStage: 4,
  },
  {
    id: 'FAST_10S',
    label: '10 秒一題',
    baseQuestionTimeMs: 10000,
    difficultyStage: 6,
  },
  {
    id: 'EXTREME_8S',
    label: '8 秒一題',
    baseQuestionTimeMs: 8000,
    difficultyStage: 10,
  },
];

function createActiveSlot(
  name: string,
  protagonistId: string,
  baseQuestionTimeMs: number,
  socialHandle?: string,
): MultiplayerPlayerSlot {
  const roleId = protagonistId || 'protag_1';
  const duelStats = getCharacterDuelStats(roleId);
  return {
    name: name.trim().slice(0, 32) || '挑戰玩家',
    socialHandle: (socialHandle ?? '').trim().slice(0, 30),
    protagonistId: roleId,
    hearts: GAME_CONFIG.INITIAL_HEARTS,
    hp: duelStats.maxHp,
    shame: duelStats.maxShame,
    inSpankState: false,
    score: 0,
    correctCount: 0,
    streak: 0,
    maxStreak: 0,
    answeredIndex: -1,
    answeredAtMs: 0,
    questionDurationMs: getProtagonistQuestionDurationMs(baseQuestionTimeMs, protagonistId),
    activeSkillUsed: false,
    shieldUsed: false,
    healUsed: false,
    scoreMultiplier: 1,
    lastScoreDelta: 0,
    lastHpDelta: 0,
    lastShameDelta: 0,
    lastAttackEffect: 'NONE',
    lastEnteredSpank: false,
    lastRecoveredSpank: false,
    lastOutcomeTag: '',
  };
}

function createEmptySlot(): MultiplayerPlayerSlot {
  return {
    name: '',
    socialHandle: '',
    protagonistId: '',
    hearts: GAME_CONFIG.INITIAL_HEARTS,
    hp: GAME_CONFIG.INITIAL_HP,
    shame: GAME_CONFIG.INITIAL_SHAME,
    inSpankState: false,
    score: 0,
    correctCount: 0,
    streak: 0,
    maxStreak: 0,
    answeredIndex: -1,
    answeredAtMs: 0,
    questionDurationMs: 0,
    activeSkillUsed: false,
    shieldUsed: false,
    healUsed: false,
    scoreMultiplier: 1,
    lastScoreDelta: 0,
    lastHpDelta: 0,
    lastShameDelta: 0,
    lastAttackEffect: 'NONE',
    lastEnteredSpank: false,
    lastRecoveredSpank: false,
    lastOutcomeTag: '',
  };
}

function createEmptySettlement(): MultiplayerSettlement {
  return {
    targetPunishHits: 0,
    loserHeartsRemaining: GAME_CONFIG.INITIAL_HEARTS,
    winnerHeartsRemaining: GAME_CONFIG.INITIAL_HEARTS,
    loserCorrectCount: 0,
    winnerCorrectCount: 0,
    failedQuestionIndex: -1,
    isTrapFailure: false,
    isEarlyFailure: false,
    isUltimateDefeat: false,
    ultimateReason: '',
  };
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export async function cleanupDuplicateAccountPresence(
  currentUid: string,
  accountKey: string,
): Promise<void> {
  if (!accountKey) return;
  try {
    const q = query(
      collection(db, 'mp_presence'),
      where('status', 'in', ['LOBBY', 'MATCHING', 'IN_MATCH']),
      where('accountKey', '==', accountKey),
      limit(10),
    );
    const snap = await getDocs(q);
    for (const docSnap of snap.docs) {
      if (docSnap.id !== currentUid) {
        await deleteDoc(docSnap.ref).catch(() => {});
      }
    }
  } catch {
    // Ignore stale duplicate cleanup failures
  }
}

export async function upsertPresence(
  uid: string,
  displayName: string,
  protagonistId: string,
  status: PresenceStatus,
  accountKey?: string,
): Promise<void> {
  const path = `mp_presence/${uid}`;
  const ref = doc(db, 'mp_presence', uid);
  const safeName = displayName.trim().slice(0, 32) || '數學挑戰者';
  const safeAccountKey = (accountKey ?? '').trim().slice(0, 48);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        accountKey: safeAccountKey,
        displayName: safeName,
        protagonistId,
        status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        accountKey: safeAccountKey,
        displayName: safeName,
        protagonistId,
        status,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removePresence(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'mp_presence', uid));
  } catch {
    // Ignore cleanup errors on unload
  }
}

export function subscribeOnlinePresence(
  onUpdate: (players: MultiplayerPresence[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'mp_presence'),
    where('status', 'in', ['LOBBY', 'MATCHING', 'IN_MATCH']),
    orderBy('updatedAt', 'desc'),
    limit(40),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const now = Date.now();
      const rawRows: MultiplayerPresence[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const updatedMs =
          typeof d.updatedAt?.toMillis === 'function' ? d.updatedAt.toMillis() : now;
        if (now - updatedMs <= 120_000) {
          rawRows.push({
            uid: String(d.uid ?? docSnap.id),
            accountKey: typeof d.accountKey === 'string' ? d.accountKey : '',
            displayName: String(d.displayName ?? '玩家'),
            protagonistId: String(d.protagonistId ?? 'protag_1'),
            status: (d.status as PresenceStatus) ?? 'LOBBY',
            updatedAtMs: updatedMs,
          });
        }
      });
      // Keep only the newest session per account (or normalized displayName fallback)
      rawRows.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      const seenKeys = new Set<string>();
      const deduped: MultiplayerPresence[] = [];
      for (const row of rawRows) {
        const dedupKey = row.accountKey ? `k:${row.accountKey}` : `u:${row.uid}`;
        if (seenKeys.has(dedupKey)) {
          continue;
        }
        seenKeys.add(dedupKey);
        deduped.push(row);
      }
      onUpdate(deduped);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'mp_presence');
    },
  );
}

async function isHostActivelyWaitingInRoom(
  hostUid: string,
  roomCreatedAtMs: number,
  nowMs: number,
): Promise<boolean> {
  const ageMs = roomCreatedAtMs > 0 ? Math.max(0, nowMs - roomCreatedAtMs) : 0;
  if (ageMs > WAITING_ROOM_MAX_AGE_MS) return false;
  if (ageMs < WAITING_ROOM_PRESENCE_GRACE_MS) return true;
  try {
    const snap = await getDoc(doc(db, 'mp_presence', hostUid));
    if (!snap.exists()) return false;
    const d = snap.data();
    if (d.status !== 'MATCHING') return false;
    const updatedMs =
      typeof d.updatedAt?.toMillis === 'function' ? d.updatedAt.toMillis() : 0;
    if (updatedMs > 0 && nowMs - updatedMs > WAITING_ROOM_PRESENCE_STALE_MS) {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

export async function deleteStaleWaitingRoom(roomCode: string): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const ref = doc(db, 'mp_rooms', code);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const room = snap.data() as MultiplayerRoom;
    if (room.phase === 'WAITING' && room.guestUid === '') {
      await deleteDoc(ref);
    }
  } catch {
    // Ignore errors if already started or deleted
  }
}

export async function cleanUpAllTestRooms(): Promise<void> {
  try {
    const q = query(
      collection(db, 'mp_rooms'),
      where('isPublic', '==', true),
      where('phase', '==', 'WAITING'),
      limit(50),
    );
    const snap = await getDocs(q);
    const now = Date.now();
    for (const docSnap of snap.docs) {
      const d = docSnap.data() as MultiplayerRoom;
      if (d.guestUid !== '') continue;
      const name = String(d.host?.name ?? '').toLowerCase();
      const createdAtMs =
        typeof (d as any).createdAt?.toMillis === 'function'
          ? (d as any).createdAt.toMillis()
          : 0;
      const isTestName =
        name.includes('hostplayer') ||
        name.includes('testhost') ||
        name.includes('test') ||
        name === 'host' ||
        name === 'player';
      if (isTestName) {
        await deleteDoc(docSnap.ref).catch(() => {});
        continue;
      }
      const hostStillWaiting = await isHostActivelyWaitingInRoom(
        d.hostUid,
        createdAtMs,
        now,
      );
      if (!hostStillWaiting) {
        await deleteDoc(docSnap.ref).catch(() => {});
      }
    }
  } catch {
    // Ignore cleanup errors
  }
}

export function subscribeWaitingRooms(
  onUpdate: (rooms: MultiplayerRoom[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'mp_rooms'),
    where('isPublic', '==', true),
    where('phase', '==', 'WAITING'),
    limit(30),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const now = Date.now();
      const list: MultiplayerRoom[] = [];
      snapshot.forEach((docSnap) => {
        const raw = docSnap.data() as MultiplayerRoom & {
          createdAt?: { toMillis?: () => number };
        };
        const createdAtMs =
          typeof raw.createdAt?.toMillis === 'function' ? raw.createdAt.toMillis() : now;
        const name = String(raw.host?.name ?? '').toLowerCase();
        const isTestName =
          name.includes('hostplayer') ||
          name.includes('testhost') ||
          name.includes('test') ||
          name === 'host' ||
          name === 'player';
        const isExpired = createdAtMs > 0 && now - createdAtMs > WAITING_ROOM_MAX_AGE_MS;
        if (isTestName || isExpired) {
          void deleteDoc(docSnap.ref).catch(() => {});
          return;
        }
        list.push({
          ...raw,
          createdAtMs,
        });
      });
      onUpdate(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'mp_rooms');
    },
  );
}

export function subscribeRoom(
  roomCode: string,
  onUpdate: (room: MultiplayerRoom | null) => void,
): Unsubscribe {
  const code = roomCode.trim().toUpperCase();
  return onSnapshot(
    doc(db, 'mp_rooms', code),
    (snapshot) => {
      if (!snapshot.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(snapshot.data() as MultiplayerRoom);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `mp_rooms/${code}`);
    },
  );
}

export async function createMatchRoom(params: {
  hostUid: string;
  hostAccountKey?: string;
  hostName: string;
  hostSocialHandle?: string;
  hostProtagonistId: string;
  isPublic: boolean;
  preset: MultiplayerPreset;
  roundNumber?: number;
}): Promise<MultiplayerRoom> {
  const deck = createShuffledQuestionDeck({
    stageNumber: params.preset.difficultyStage,
    protagonistId: params.hostProtagonistId,
  });
  const drawn = pickFairMatchQuestions(deck, GAME_CONFIG.QUESTIONS_PER_MATCH, {
    stageNumber: params.preset.difficultyStage,
    protagonistId: params.hostProtagonistId,
  });

  const code = generateRoomCode();
  const roomData: MultiplayerRoom = {
    code,
    isPublic: params.isPublic,
    baseQuestionTimeMs: params.preset.baseQuestionTimeMs,
    difficultyStage: params.preset.difficultyStage,
    phase: 'WAITING',
    roundNumber: params.roundNumber ?? 1,
    hostUid: params.hostUid,
    guestUid: '',
    hostAccountKey: (params.hostAccountKey ?? '').trim().slice(0, 48),
    guestAccountKey: '',
    host: createActiveSlot(
      params.hostName,
      params.hostProtagonistId,
      params.preset.baseQuestionTimeMs,
      params.hostSocialHandle,
    ),
    guest: createEmptySlot(),
    questionIds: drawn.questions.map((q) => q.id),
    questionOrders: drawn.questionOrders,
    questionIndex: 0,
    questionStartedAtMs: 0,
    revealCorrectIndex: -1,
    lastRoundHeadline: '',
    winnerUid: '',
    loserUid: '',
    endReason: '',
    settlement: createEmptySettlement(),
    punishHits: 0,
    punishLog: [],
    loserAllDefeated: false,
    lineupHits: 0,
    lineupMessage: '',
    rematchRoomCode: '',
  };

  try {
    await setDoc(doc(db, 'mp_rooms', code), {
      ...roomData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return roomData;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `mp_rooms/${code}`);
  }
}

export async function joinMatchRoom(params: {
  roomCode: string;
  guestUid: string;
  guestAccountKey?: string;
  guestName: string;
  guestSocialHandle?: string;
  guestProtagonistId: string;
}): Promise<MultiplayerRoom> {
  const code = params.roomCode.trim().toUpperCase();
  const ref = doc(db, 'mp_rooms', code);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('找不到該對戰房間代碼，請確認房號是否正確。');
      }
      const room = snap.data() as MultiplayerRoom;
      if (room.phase !== 'WAITING' || room.guestUid !== '') {
        throw new Error('此對戰房間已滿員或已開始測驗。');
      }
      if (room.hostUid === params.guestUid) {
        throw new Error('無法加入自己建立的房間，請開啟新分頁或用其他裝置測試。');
      }
      const guestSlot = createActiveSlot(
        params.guestName,
        params.guestProtagonistId,
        room.baseQuestionTimeMs,
        params.guestSocialHandle,
      );
      const safeGuestKey = (params.guestAccountKey ?? '').trim().slice(0, 48);
      tx.update(ref, {
        guestUid: params.guestUid,
        guestAccountKey: safeGuestKey,
        guest: guestSlot,
        phase: 'COUNTDOWN',
        updatedAt: serverTimestamp(),
      });
      return {
        ...room,
        guestUid: params.guestUid,
        guestAccountKey: safeGuestKey,
        guest: guestSlot,
        phase: 'COUNTDOWN',
      };
    });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('找不到') || (error instanceof Error && error.message.startsWith('此對戰')) || (error instanceof Error && error.message.startsWith('無法加入'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `mp_rooms/${code}`);
  }
}

export async function quickMatchOrCreateRoom(params: {
  uid: string;
  accountKey?: string;
  displayName: string;
  socialHandle?: string;
  protagonistId: string;
  preset: MultiplayerPreset;
}): Promise<{ room: MultiplayerRoom; role: 'HOST' | 'GUEST' }> {
  try {
    const q = query(
      collection(db, 'mp_rooms'),
      where('isPublic', '==', true),
      where('phase', '==', 'WAITING'),
      limit(15),
    );
    const snap = await getDocs(q);
    const now = Date.now();
    for (const docSnap of snap.docs) {
      const candidate = docSnap.data() as MultiplayerRoom & {
        createdAt?: { toMillis?: () => number };
      };
      const createdAtMs =
        typeof candidate.createdAt?.toMillis === 'function'
          ? candidate.createdAt.toMillis()
          : 0;
      const hostActive = await isHostActivelyWaitingInRoom(
        candidate.hostUid,
        createdAtMs,
        now,
      );
      if (!hostActive && candidate.guestUid === '') {
        await deleteDoc(docSnap.ref).catch(() => {});
        continue;
      }
      if (candidate.hostUid !== params.uid && candidate.guestUid === '') {
        try {
          const joined = await joinMatchRoom({
            roomCode: candidate.code,
            guestUid: params.uid,
            guestAccountKey: params.accountKey,
            guestName: params.displayName,
            guestSocialHandle: params.socialHandle,
            guestProtagonistId: params.protagonistId,
          });
          return { room: joined, role: 'GUEST' };
        } catch {
          // Someone else grabbed the room simultaneously, continue trying next room
        }
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'mp_rooms');
  }

  const created = await createMatchRoom({
    hostUid: params.uid,
    hostAccountKey: params.accountKey,
    hostName: params.displayName,
    hostSocialHandle: params.socialHandle,
    hostProtagonistId: params.protagonistId,
    isPublic: true,
    preset: params.preset,
  });
  return { room: created, role: 'HOST' };
}

export async function leaveWaitingRoom(roomCode: string, uid: string): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const ref = doc(db, 'mp_rooms', code);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const room = snap.data() as MultiplayerRoom;
    if (room.hostUid === uid && room.phase === 'WAITING' && room.guestUid === '') {
      await deleteDoc(ref);
    }
  } catch {
    // Ignore leave errors if already started or deleted
  }
}

export async function startFirstQuestion(roomCode: string): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const ref = doc(db, 'mp_rooms', code);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = snap.data() as MultiplayerRoom;
      if (room.phase !== 'COUNTDOWN' || room.guestUid === '') return;
      tx.update(ref, {
        phase: 'QUESTION',
        questionStartedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `mp_rooms/${code}`);
  }
}

export async function triggerPlayerActiveAbility(
  roomCode: string,
  uid: string,
): Promise<boolean> {
  const code = roomCode.trim().toUpperCase();
  const ref = doc(db, 'mp_rooms', code);
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return false;
      const room = snap.data() as MultiplayerRoom;
      if (room.phase !== 'QUESTION') return false;

      const isHost = room.hostUid === uid;
      const isGuest = room.guestUid === uid;
      if (!isHost && !isGuest) return false;

      const slotKey = isHost ? 'host' : 'guest';
      const slot = isHost ? room.host : room.guest;
      if (slot.activeSkillUsed || slot.answeredIndex !== -1) return false;

      const ability = getProtagonistAbility(slot.protagonistId);
      if (!ability.isActiveSkill) return false;

      const nextSlot: MultiplayerPlayerSlot = {
        ...slot,
        activeSkillUsed: true,
      };

      if (ability.kind === 'TIME_BOOST' || ability.kind === 'ELIMINATE_AND_TIME') {
        const boost = Math.min(
          GAME_CONFIG.MAX_EXTRA_TIME_SKILL_MS,
          ability.activeTimeBoostMs ?? GAME_CONFIG.MAX_EXTRA_TIME_SKILL_MS,
        );
        nextSlot.questionDurationMs = Math.min(
          room.baseQuestionTimeMs + GAME_CONFIG.MAX_EXTRA_TIME_SKILL_MS,
          slot.questionDurationMs + boost,
        );
      }

      tx.update(ref, {
        [slotKey]: nextSlot,
        updatedAt: serverTimestamp(),
      });
      return true;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `mp_rooms/${code}`);
  }
}

function resolveDuelSlotsRound(
  hostSlot: MultiplayerPlayerSlot,
  guestSlot: MultiplayerPlayerSlot,
  question: TriviaQuestion,
): {
  resolvedHost: MultiplayerPlayerSlot;
  resolvedGuest: MultiplayerPlayerSlot;
  roundHeadline: string;
} {
  const hostAbility = getProtagonistAbility(hostSlot.protagonistId);
  const guestAbility = getProtagonistAbility(guestSlot.protagonistId);

  const hostIsCorrect = hostSlot.answeredIndex === question.correctIndex;
  const guestIsCorrect = guestSlot.answeredIndex === question.correctIndex;

  const hostElapsedMs =
    hostSlot.answeredIndex >= 0
      ? Math.max(0, hostSlot.questionDurationMs - hostSlot.answeredAtMs)
      : hostSlot.questionDurationMs;
  const guestElapsedMs =
    guestSlot.answeredIndex >= 0
      ? Math.max(0, guestSlot.questionDurationMs - guestSlot.answeredAtMs)
      : guestSlot.questionDurationMs;

  const hostStreak = hostIsCorrect ? hostSlot.streak + 1 : 0;
  const guestStreak = guestIsCorrect ? guestSlot.streak + 1 : 0;

  const hostStats = getCharacterDuelStats(hostSlot.protagonistId);
  const guestStats = getCharacterDuelStats(guestSlot.protagonistId);

  let hostHpStart = hostSlot.hp ?? hostStats.maxHp;
  let hostHealUsed = hostSlot.healUsed;
  let hostHealed = false;
  if (
    hostIsCorrect &&
    hostAbility.kind === 'STREAK_HEAL' &&
    !hostHealUsed &&
    hostStreak >= 4 &&
    hostHpStart < hostStats.maxHp
  ) {
    hostHpStart = Math.min(hostStats.maxHp, hostHpStart + GAME_CONFIG.STREAK_HEAL_HP);
    hostHealUsed = true;
    hostHealed = true;
  }

  let guestHpStart = guestSlot.hp ?? guestStats.maxHp;
  let guestHealUsed = guestSlot.healUsed;
  let guestHealed = false;
  if (
    guestIsCorrect &&
    guestAbility.kind === 'STREAK_HEAL' &&
    !guestHealUsed &&
    guestStreak >= 4 &&
    guestHpStart < guestStats.maxHp
  ) {
    guestHpStart = Math.min(guestStats.maxHp, guestHpStart + GAME_CONFIG.STREAK_HEAL_HP);
    guestHealUsed = true;
    guestHealed = true;
  }

  const duel = resolveDuelRound({
    isSpecialQuestion: Boolean(question.isTrapWarning),
    a: {
      isCorrect: hostIsCorrect,
      elapsedMs: hostElapsedMs,
      hp: hostHpStart,
      shame: hostSlot.shame ?? hostStats.maxShame,
      maxHp: hostStats.maxHp,
      maxShame: hostStats.maxShame,
      inSpankState: Boolean(hostSlot.inSpankState),
      shieldAvailable: hostAbility.kind === 'HEART_SHIELD' && !hostSlot.shieldUsed,
    },
    b: {
      isCorrect: guestIsCorrect,
      elapsedMs: guestElapsedMs,
      hp: guestHpStart,
      shame: guestSlot.shame ?? guestStats.maxShame,
      maxHp: guestStats.maxHp,
      maxShame: guestStats.maxShame,
      inSpankState: Boolean(guestSlot.inSpankState),
      shieldAvailable: guestAbility.kind === 'HEART_SHIELD' && !guestSlot.shieldUsed,
    },
    aLabel: hostSlot.name || '房主',
    bLabel: guestSlot.name || '挑戰者',
    tieBreakWinner: hostSlot.answeredAtMs >= guestSlot.answeredAtMs ? 'A' : 'B',
  });

  const resolvedHost: MultiplayerPlayerSlot = {
    ...hostSlot,
    hp: duel.a.nextHp,
    shame: duel.a.nextShame,
    inSpankState: duel.a.nextInSpankState,
    hearts:
      duel.a.nextHp <= 0 || duel.a.nextShame <= 0
        ? 0
        : duel.a.nextHp > hostStats.maxHp * 0.5
          ? 2
          : 1,
    score: 0,
    correctCount: hostSlot.correctCount + (hostIsCorrect ? 1 : 0),
    streak: hostStreak,
    maxStreak: Math.max(hostSlot.maxStreak, hostStreak),
    shieldUsed: hostSlot.shieldUsed || duel.a.shieldBlocked,
    healUsed: hostHealUsed,
    lastScoreDelta: 0,
    lastHpDelta: duel.a.hpDelta + (hostHealed ? GAME_CONFIG.STREAK_HEAL_HP : 0),
    lastShameDelta: duel.a.shameDelta,
    lastAttackEffect: duel.a.attackEffect,
    lastEnteredSpank: duel.a.enteredSpankState,
    lastRecoveredSpank: duel.a.recoveredFromSpankState,
    lastOutcomeTag: hostHealed && duel.a.isWinner ? 'STREAK_HEAL' : duel.a.outcomeTag,
  };

  const resolvedGuest: MultiplayerPlayerSlot = {
    ...guestSlot,
    hp: duel.b.nextHp,
    shame: duel.b.nextShame,
    inSpankState: duel.b.nextInSpankState,
    hearts:
      duel.b.nextHp <= 0 || duel.b.nextShame <= 0
        ? 0
        : duel.b.nextHp > guestStats.maxHp * 0.5
          ? 2
          : 1,
    score: 0,
    correctCount: guestSlot.correctCount + (guestIsCorrect ? 1 : 0),
    streak: guestStreak,
    maxStreak: Math.max(guestSlot.maxStreak, guestStreak),
    shieldUsed: guestSlot.shieldUsed || duel.b.shieldBlocked,
    healUsed: guestHealUsed,
    lastScoreDelta: 0,
    lastHpDelta: duel.b.hpDelta + (guestHealed ? GAME_CONFIG.STREAK_HEAL_HP : 0),
    lastShameDelta: duel.b.shameDelta,
    lastAttackEffect: duel.b.attackEffect,
    lastEnteredSpank: duel.b.enteredSpankState,
    lastRecoveredSpank: duel.b.recoveredFromSpankState,
    lastOutcomeTag: guestHealed && duel.b.isWinner ? 'STREAK_HEAL' : duel.b.outcomeTag,
  };

  return {
    resolvedHost,
    resolvedGuest,
    roundHeadline: duel.roundHeadline.slice(0, 150),
  };
}

export async function submitMatchAnswer(
  roomCode: string,
  uid: string,
  chosenIndex: number, // 0..3 or -2 for timeout
  remainingMs: number,
): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const ref = doc(db, 'mp_rooms', code);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = snap.data() as MultiplayerRoom;
      if (room.phase !== 'QUESTION') return;

      const isHost = room.hostUid === uid;
      const isGuest = room.guestUid === uid;
      if (!isHost && !isGuest) return;

      const slotKey = isHost ? 'host' : 'guest';
      const mySlot = isHost ? room.host : room.guest;
      const otherSlot = isHost ? room.guest : room.host;

      if (mySlot.answeredIndex !== -1) return;

      const safeChosen = chosenIndex >= 0 && chosenIndex <= 3 ? chosenIndex : -2;
      const safeRemaining =
        safeChosen >= 0
          ? Math.max(0, Math.min(mySlot.questionDurationMs, Math.round(remainingMs)))
          : 0;

      const updatedMySlot: MultiplayerPlayerSlot = {
        ...mySlot,
        answeredIndex: safeChosen,
        answeredAtMs: safeRemaining,
      };

      const finalOtherSlot: MultiplayerPlayerSlot = otherSlot;

      const bothResolved = finalOtherSlot.answeredIndex !== -1;

      if (!bothResolved) {
        tx.update(ref, {
          [slotKey]: updatedMySlot,
          updatedAt: serverTimestamp(),
        });
        return;
      }

      const localQIdx = room.questionIndex % room.questionIds.length;
      const qId = room.questionIds[localQIdx];
      const qOrder = room.questionOrders[localQIdx];
      const question = buildTriviaQuestionFromSync(qId, qOrder);
      if (!question) return;

      const nextHost = isHost ? updatedMySlot : finalOtherSlot;
      const nextGuest = isHost ? finalOtherSlot : updatedMySlot;

      const { resolvedHost, resolvedGuest, roundHeadline } = resolveDuelSlotsRound(
        nextHost,
        nextGuest,
        question,
      );

      tx.update(ref, {
        phase: 'REVEAL',
        host: resolvedHost,
        guest: resolvedGuest,
        revealCorrectIndex: question.correctIndex,
        lastRoundHeadline: roundHeadline,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `mp_rooms/${code}`);
  }
}

export async function resolveRoundIfDeadlinePassed(
  roomCode: string,
  forceAfterLocalTimeout = false,
): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const ref = doc(db, 'mp_rooms', code);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = snap.data() as MultiplayerRoom;
      if (room.phase !== 'QUESTION') return;

      const bothAlreadyResolved =
        room.host.answeredIndex !== -1 && room.guest.answeredIndex !== -1;
      const maxDuration = Math.max(room.host.questionDurationMs, room.guest.questionDurationMs);
      if (
        !bothAlreadyResolved &&
        !forceAfterLocalTimeout &&
        Date.now() < room.questionStartedAtMs + maxDuration + 1000
      ) {
        return;
      }

      const localQIdx = room.questionIndex % room.questionIds.length;
      const qId = room.questionIds[localQIdx];
      const qOrder = room.questionOrders[localQIdx];
      const question = buildTriviaQuestionFromSync(qId, qOrder);
      if (!question) return;

      const nextHost: MultiplayerPlayerSlot =
        room.host.answeredIndex === -1
          ? { ...room.host, answeredIndex: -2, answeredAtMs: 0 }
          : room.host;
      const nextGuest: MultiplayerPlayerSlot =
        room.guest.answeredIndex === -1
          ? { ...room.guest, answeredIndex: -2, answeredAtMs: 0 }
          : room.guest;

      const { resolvedHost, resolvedGuest, roundHeadline } = resolveDuelSlotsRound(
        nextHost,
        nextGuest,
        question,
      );

      tx.update(ref, {
        phase: 'REVEAL',
        host: resolvedHost,
        guest: resolvedGuest,
        revealCorrectIndex: question.correctIndex,
        lastRoundHeadline: roundHeadline,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `mp_rooms/${code}`);
  }
}

export async function advanceNextOrFinalizeMatch(roomCode: string): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const ref = doc(db, 'mp_rooms', code);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = snap.data() as MultiplayerRoom;
      if (room.phase !== 'REVEAL') return;

      const hostStats = getCharacterDuelStats(room.host.protagonistId);
      const guestStats = getCharacterDuelStats(room.guest.protagonistId);
      const hostDefeat = getDuelDefeatInfo(
        room.host.hp ?? hostStats.maxHp,
        room.host.shame ?? hostStats.maxShame,
      );
      const guestDefeat = getDuelDefeatInfo(
        room.guest.hp ?? guestStats.maxHp,
        room.guest.shame ?? guestStats.maxShame,
      );

      // Case 1: One or both players hit 0 HP or 0 Shame -> PUNISHMENT
      if (hostDefeat.defeated || guestDefeat.defeated) {
        let winnerUid = '';
        let loserUid = '';
        let loserDefeatInfo = hostDefeat;

        if (hostDefeat.defeated && !guestDefeat.defeated) {
          winnerUid = room.guestUid;
          loserUid = room.hostUid;
          loserDefeatInfo = hostDefeat;
        } else if (guestDefeat.defeated && !hostDefeat.defeated) {
          winnerUid = room.hostUid;
          loserUid = room.guestUid;
          loserDefeatInfo = guestDefeat;
        } else {
          // Tie-break by remaining total HP+Shame, then correctCount
          const hostTotal = (room.host.hp ?? 0) + (room.host.shame ?? 0);
          const guestTotal = (room.guest.hp ?? 0) + (room.guest.shame ?? 0);
          if (hostTotal !== guestTotal) {
            const hostWins = hostTotal > guestTotal;
            winnerUid = hostWins ? room.hostUid : room.guestUid;
            loserUid = hostWins ? room.guestUid : room.hostUid;
            loserDefeatInfo = hostWins ? guestDefeat : hostDefeat;
          } else {
            const hostWins = room.host.correctCount >= room.guest.correctCount;
            winnerUid = hostWins ? room.hostUid : room.guestUid;
            loserUid = hostWins ? room.guestUid : room.hostUid;
            loserDefeatInfo = hostWins ? guestDefeat : hostDefeat;
          }
        }

        const isUltimate = loserDefeatInfo.isUltimate;
        const targetHits = isUltimate
          ? GAME_CONFIG.ULTIMATE_PUNISH_HITS
          : GAME_CONFIG.MAX_PUNISH_HITS;
        const winnerSlot = winnerUid === room.hostUid ? room.host : room.guest;
        const loserSlot = loserUid === room.hostUid ? room.host : room.guest;

        tx.update(ref, {
          phase: 'PUNISHMENT',
          host: room.host,
          guest: room.guest,
          winnerUid,
          loserUid,
          endReason: isUltimate ? 'SHAME_DEPLETED' : 'HP_DEPLETED',
          settlement: {
            targetPunishHits: targetHits,
            loserHeartsRemaining: 0,
            winnerHeartsRemaining: winnerSlot.hearts,
            loserCorrectCount: loserSlot.correctCount,
            winnerCorrectCount: winnerSlot.correctCount,
            failedQuestionIndex: room.questionIndex,
            isTrapFailure: isUltimate,
            isEarlyFailure: false,
            isUltimateDefeat: isUltimate,
            ultimateReason: isUltimate ? 'SHAME_ZERO' : 'HP_ZERO',
          },
          punishHits: 0,
          punishLog: [],
          updatedAt: serverTimestamp(),
        });
        return;
      }

      // Case 2: Endless duel continues — draw a fresh 10-question rolling batch every 10 rounds
      const nextIndex = Math.min(999, room.questionIndex + 1);
      let nextQuestionIds = room.questionIds;
      let nextQuestionOrders = room.questionOrders;
      if (nextIndex % 10 === 0) {
        const deck = createShuffledQuestionDeck({
          stageNumber: room.difficultyStage,
          seedHint: Date.now() + nextIndex,
        });
        const drawn = pickFairMatchQuestions(
          deck,
          10,
          { stageNumber: room.difficultyStage, seedHint: Date.now() + nextIndex },
          room.questionIds,
        );
        if (drawn.questions.length === 10) {
          nextQuestionIds = drawn.questions.map((q) => q.id);
          nextQuestionOrders = drawn.questionOrders;
        }
      }

      const nextHost: MultiplayerPlayerSlot = {
        ...room.host,
        answeredIndex: -1,
        answeredAtMs: 0,
        questionDurationMs: getProtagonistQuestionDurationMs(
          room.baseQuestionTimeMs,
          room.host.protagonistId,
        ),
        scoreMultiplier: 1,
        lastScoreDelta: 0,
        lastHpDelta: 0,
        lastShameDelta: 0,
        lastAttackEffect: 'NONE',
        lastEnteredSpank: false,
        lastRecoveredSpank: false,
        lastOutcomeTag: '',
      };
      const nextGuest: MultiplayerPlayerSlot = {
        ...room.guest,
        answeredIndex: -1,
        answeredAtMs: 0,
        questionDurationMs: getProtagonistQuestionDurationMs(
          room.baseQuestionTimeMs,
          room.guest.protagonistId,
        ),
        scoreMultiplier: 1,
        lastScoreDelta: 0,
        lastHpDelta: 0,
        lastShameDelta: 0,
        lastAttackEffect: 'NONE',
        lastEnteredSpank: false,
        lastRecoveredSpank: false,
        lastOutcomeTag: '',
      };

      tx.update(ref, {
        phase: 'QUESTION',
        questionIndex: nextIndex,
        questionIds: nextQuestionIds,
        questionOrders: nextQuestionOrders,
        questionStartedAtMs: Date.now(),
        host: nextHost,
        guest: nextGuest,
        revealCorrectIndex: -1,
        lastRoundHeadline: '',
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `mp_rooms/${code}`);
  }
}

export async function deliverMultiplayerPunishStrike(
  roomCode: string,
  line: string,
): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const ref = doc(db, 'mp_rooms', code);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = snap.data() as MultiplayerRoom;
      if (room.phase !== 'PUNISHMENT') return;
      if (room.punishHits >= room.settlement.targetPunishHits) return;

      const nextHits = room.punishHits + 1;
      const safeLine = line.trim().slice(0, 120) || '「啪～」手掌羞恥地落在小屁股上！';
      const nextLog = [...room.punishLog, safeLine].slice(0, 20);

      tx.update(ref, {
        punishHits: nextHits,
        punishLog: nextLog,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `mp_rooms/${code}`);
  }
}

export async function fastCompleteMultiplayerPunishment(
  roomCode: string,
  presetLines: string[] = [],
): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const ref = doc(db, 'mp_rooms', code);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = snap.data() as MultiplayerRoom;
      if (room.phase !== 'PUNISHMENT') return;
      const targetHits = Math.max(
        1,
        Math.min(GAME_CONFIG.ULTIMATE_PUNISH_HITS, room.settlement.targetPunishHits || GAME_CONFIG.MAX_PUNISH_HITS),
      );
      if (room.punishHits >= targetHits) return;

      const addedLogs: string[] = [];
      for (let h = room.punishHits; h < targetHits - 1; h++) {
        const line = presetLines[h % Math.max(1, presetLines.length)]?.trim();
        if (line) {
          addedLogs.push(line.slice(0, 120));
        }
      }
      addedLogs.push('「操作逾時，系統已快速完成剩餘打屁股懲罰！」');
      const nextLog = [...room.punishLog, ...addedLogs].slice(-20);

      tx.update(ref, {
        punishHits: targetHits,
        punishLog: nextLog,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `mp_rooms/${code}`);
  }
}

export async function markRoomLoserAllDefeated(roomCode: string): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const ref = doc(db, 'mp_rooms', code);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = snap.data() as MultiplayerRoom;
      if (room.phase !== 'PUNISHMENT' || room.loserAllDefeated) return;
      tx.update(ref, {
        loserAllDefeated: true,
        updatedAt: serverTimestamp(),
      });
    });
  } catch {
    // Non-fatal if already transitioned
  }
}

export async function completeMultiplayerPunishment(
  roomCode: string,
  forceLineupPunish = false,
): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const ref = doc(db, 'mp_rooms', code);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = snap.data() as MultiplayerRoom;
      if (room.phase !== 'PUNISHMENT') return;
      if (room.punishHits < room.settlement.targetPunishHits) return;

      const shouldEnterLineup = Boolean(room.loserAllDefeated || forceLineupPunish);
      if (shouldEnterLineup) {
        tx.update(ref, {
          phase: 'LINEUP_PUNISH',
          loserAllDefeated: true,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(ref, {
          phase: 'SUMMARY',
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `mp_rooms/${code}`);
  }
}

export async function deliverLineupPunishStrike(
  roomCode: string,
  message: string,
): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const ref = doc(db, 'mp_rooms', code);
  const safeMsg = message.trim().slice(0, 120);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = snap.data() as MultiplayerRoom;
      if (room.phase !== 'LINEUP_PUNISH') return;
      if (room.lineupHits >= 6) return;

      tx.update(ref, {
        lineupHits: room.lineupHits + 1,
        lineupMessage: safeMsg || room.lineupMessage || '',
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `mp_rooms/${code}`);
  }
}

export async function completeLineupPunishment(
  roomCode: string,
  finalMessage: string,
): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const ref = doc(db, 'mp_rooms', code);
  const safeMsg = finalMessage.trim().slice(0, 120);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = snap.data() as MultiplayerRoom;
      if (room.phase !== 'LINEUP_PUNISH') return;

      tx.update(ref, {
        phase: 'SUMMARY',
        lineupHits: Math.max(room.lineupHits, 6),
        lineupMessage: safeMsg || room.lineupMessage || '全部主角排隊打屁股完畢囉！',
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `mp_rooms/${code}`);
  }
}

export async function setRematchRoomCode(
  oldRoomCode: string,
  newRoomCode: string,
): Promise<void> {
  const oldCode = oldRoomCode.trim().toUpperCase();
  const newCode = newRoomCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,8}$/.test(newCode)) return;
  const ref = doc(db, 'mp_rooms', oldCode);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = snap.data() as MultiplayerRoom;
      if (room.phase !== 'SUMMARY' || room.rematchRoomCode) return;
      tx.update(ref, {
        rematchRoomCode: newCode,
        updatedAt: serverTimestamp(),
      });
    });
  } catch {
    // Non-fatal if opponent already linked a rematch room
  }
}

export async function forfeitMultiplayerMatch(roomCode: string, uid: string): Promise<void> {
  const code = roomCode.trim().toUpperCase();
  const ref = doc(db, 'mp_rooms', code);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const room = snap.data() as MultiplayerRoom;
      if (!['COUNTDOWN', 'QUESTION', 'REVEAL'].includes(room.phase)) return;

      const isHost = room.hostUid === uid;
      const winnerUid = isHost ? room.guestUid : room.hostUid;
      const loserUid = isHost ? room.hostUid : room.guestUid;
      const winnerSlot = isHost ? room.guest : room.host;
      const loserSlot = isHost ? room.host : room.guest;

      tx.update(ref, {
        phase: 'SUMMARY',
        host: room.host,
        guest: room.guest,
        winnerUid,
        loserUid,
        endReason: 'FORFEIT',
        settlement: {
          targetPunishHits: 0,
          loserHeartsRemaining: loserSlot.hearts,
          winnerHeartsRemaining: winnerSlot.hearts,
          loserCorrectCount: loserSlot.correctCount,
          winnerCorrectCount: winnerSlot.correctCount,
          failedQuestionIndex: room.questionIndex,
          isTrapFailure: false,
          isEarlyFailure: false,
          isUltimateDefeat: false,
          ultimateReason: '',
        },
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `mp_rooms/${code}`);
  }
}

export type PokeStatus = 'PENDING' | 'ACCEPTED' | 'DISMISSED';

export interface MultiplayerPoke {
  id: string;
  fromUid: string;
  fromName: string;
  fromProtagonistId: string;
  toUid: string;
  toName: string;
  roomCode: string;
  status: PokeStatus;
  updatedAtMs: number;
}

export const POKE_EXPIRE_MS = 90_000;

export function buildPokeDocId(fromUid: string, toUid: string): string {
  const safeFrom = fromUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 56);
  const safeTo = toUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 56);
  return `${safeFrom}__${safeTo}`.slice(0, 128);
}

export async function sendPokeInvite(params: {
  fromUid: string;
  fromName: string;
  fromProtagonistId: string;
  toUid: string;
  toName: string;
  roomCode?: string;
}): Promise<void> {
  if (!params.fromUid || !params.toUid || params.fromUid === params.toUid) {
    return;
  }
  const pokeId = buildPokeDocId(params.fromUid, params.toUid);
  const ref = doc(db, 'mp_pokes', pokeId);
  const safeFromName = params.fromName.trim().slice(0, 32) || '挑戰玩家';
  const safeToName = params.toName.trim().slice(0, 32) || '在線玩家';
  const safeProtagId = params.fromProtagonistId.trim().slice(0, 32) || 'protag_1';
  const cleanCode = (params.roomCode ?? '').trim().toUpperCase();
  const safeRoomCode = /^[A-Z0-9]{4,8}$/.test(cleanCode) ? cleanCode : '';

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        tx.set(ref, {
          id: pokeId,
          fromUid: params.fromUid,
          fromName: safeFromName,
          fromProtagonistId: safeProtagId,
          toUid: params.toUid,
          toName: safeToName,
          roomCode: safeRoomCode,
          status: 'PENDING',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(ref, {
          fromName: safeFromName,
          fromProtagonistId: safeProtagId,
          toName: safeToName,
          roomCode: safeRoomCode,
          status: 'PENDING',
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `mp_pokes/${pokeId}`);
  }
}

export function subscribeIncomingPokes(
  toUid: string,
  onUpdate: (pokes: MultiplayerPoke[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'mp_pokes'),
    where('toUid', '==', toUid),
    where('status', '==', 'PENDING'),
    limit(15),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const now = Date.now();
      const rows: MultiplayerPoke[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const updatedMs =
          typeof d.updatedAt?.toMillis === 'function' ? d.updatedAt.toMillis() : now;
        if (now - updatedMs <= POKE_EXPIRE_MS) {
          rows.push({
            id: String(d.id ?? docSnap.id),
            fromUid: String(d.fromUid ?? ''),
            fromName: String(d.fromName ?? '玩家'),
            fromProtagonistId: String(d.fromProtagonistId ?? 'protag_1'),
            toUid: String(d.toUid ?? toUid),
            toName: String(d.toName ?? '你'),
            roomCode: String(d.roomCode ?? ''),
            status: (d.status as PokeStatus) ?? 'PENDING',
            updatedAtMs: updatedMs,
          });
        }
      });
      rows.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onUpdate(rows);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'mp_pokes');
    },
  );
}

export async function respondToPokeInvite(
  pokeId: string,
  nextStatus: 'ACCEPTED' | 'DISMISSED',
): Promise<void> {
  if (!pokeId) return;
  const ref = doc(db, 'mp_pokes', pokeId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const cur = snap.data();
      if (cur.status !== 'PENDING') return;
      tx.update(ref, {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `mp_pokes/${pokeId}`);
  }
}

export const DM_RETENTION_MS = 3 * 60 * 60 * 1000;
const DM_CLEANUP_BUFFER_MS = 30_000;
export const DM_MAX_TEXT_LEN = 200;

export interface DirectMessage {
  id: string;
  threadId: string;
  fromUid: string;
  fromAccountKey?: string;
  fromName: string;
  fromProtagonistId: string;
  toUid: string;
  toAccountKey?: string;
  toName: string;
  text: string;
  isRead: boolean;
  createdAtMs: number;
  pending?: boolean;
}

function sanitizeAccountKey(raw?: string): string {
  const clean = (raw ?? '').trim().toLowerCase();
  return /^[a-z0-9_-]{4,48}$/.test(clean) ? clean : '';
}

export function formatFriendlyDmError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const lower = raw.toLowerCase();
  if (lower.includes('permission-denied') || lower.includes('insufficient permissions')) {
    return '私訊權限遭拒，請重新整理頁面後再試。';
  }
  if (lower.includes('unavailable') || lower.includes('offline') || lower.includes('network')) {
    return '網路連線異常，目前無法同步私訊。';
  }
  if (lower.includes('resource-exhausted') || lower.includes('quota')) {
    return '目前私訊流量已達上限，請稍後再試。';
  }
  if (lower.includes('failed-precondition')) {
    return '私訊資料索引尚未就緒，請稍後再試。';
  }
  if (raw && /[\u4e00-\u9fff]/.test(raw) && !raw.startsWith('{')) {
    return raw;
  }
  return '私訊傳送或同步失敗，請稍後再試。';
}

export function buildDmThreadId(keyA: string, keyB: string): string {
  const safeA = keyA.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 56);
  const safeB = keyB.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 56);
  const pair = safeA <= safeB ? [safeA, safeB] : [safeB, safeA];
  return `${pair[0]}__${pair[1]}`.slice(0, 128);
}

function buildDmDocId(): string {
  const ts = Date.now().toString(36);
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 8)}`;
  return `dm_${ts}_${rand}`.slice(0, 128);
}

export async function sendDirectMessage(params: {
  fromUid: string;
  fromAccountKey?: string;
  fromName: string;
  fromProtagonistId: string;
  toUid: string;
  toAccountKey?: string;
  toName: string;
  text: string;
}): Promise<DirectMessage> {
  const cleanText = params.text.trim().slice(0, DM_MAX_TEXT_LEN);
  if (!cleanText) {
    throw new Error('請先輸入私訊內容。');
  }
  if (!params.fromUid || !params.toUid) {
    throw new Error('找不到收件玩家資料，請重新整理後再試。');
  }
  const safeFromAcct = sanitizeAccountKey(params.fromAccountKey);
  const safeToAcct = sanitizeAccountKey(params.toAccountKey);
  if (params.fromUid === params.toUid || (safeFromAcct && safeToAcct && safeFromAcct === safeToAcct)) {
    throw new Error('無法傳送私訊給自己。');
  }

  const msgId = buildDmDocId();
  const threadId =
    safeFromAcct && safeToAcct
      ? buildDmThreadId(safeFromAcct, safeToAcct)
      : buildDmThreadId(params.fromUid, params.toUid);
  const safeFromName = params.fromName.trim().slice(0, 32) || '挑戰玩家';
  const safeToName = params.toName.trim().slice(0, 32) || '在線玩家';
  const safeProtagId =
    params.fromProtagonistId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'protag_1';

  const payload: Record<string, unknown> = {
    id: msgId,
    threadId,
    fromUid: params.fromUid,
    fromName: safeFromName,
    fromProtagonistId: safeProtagId,
    toUid: params.toUid,
    toName: safeToName,
    text: cleanText,
    isRead: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (safeFromAcct) {
    payload.fromAccountKey = safeFromAcct;
  }
  if (safeToAcct) {
    payload.toAccountKey = safeToAcct;
  }

  try {
    await setDoc(doc(db, 'mp_direct_messages', msgId), payload);
  } catch (error) {
    console.error('sendDirectMessage failed:', error);
    try {
      handleFirestoreError(error, OperationType.CREATE, `mp_direct_messages/${msgId}`);
    } catch {
      // Throw a clear user-facing error instead of raw serialized JSON
    }
    throw new Error(formatFriendlyDmError(error));
  }

  return {
    id: msgId,
    threadId,
    fromUid: params.fromUid,
    fromAccountKey: safeFromAcct || undefined,
    fromName: safeFromName,
    fromProtagonistId: safeProtagId,
    toUid: params.toUid,
    toAccountKey: safeToAcct || undefined,
    toName: safeToName,
    text: cleanText,
    isRead: false,
    createdAtMs: Date.now(),
    pending: true,
  };
}

export function subscribeDirectMessages(
  myUid: string,
  onUpdate: (messages: DirectMessage[]) => void,
  options?: {
    myAccountKey?: string;
    onError?: (friendlyError: string) => void;
  },
): Unsubscribe {
  const safeAccountKey = sanitizeAccountKey(options?.myAccountKey);
  const bucketMaps = new Map<string, Map<string, DirectMessage>>();
  const cleanedExpiredIds = new Set<string>();
  let reportedError = false;

  const emitMerged = () => {
    const now = Date.now();
    const merged = new Map<string, DirectMessage>();
    for (const bucket of bucketMaps.values()) {
      for (const msg of bucket.values()) {
        if (now - msg.createdAtMs <= DM_RETENTION_MS) {
          merged.set(msg.id, msg);
        }
      }
    }
    const list = Array.from(merged.values()).sort(
      (a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id),
    );
    if (reportedError) {
      reportedError = false;
      options?.onError?.('');
    }
    onUpdate(list);
  };

  const processSnapshot = (
    bucketKey: string,
    snapshot: QuerySnapshot<DocumentData, DocumentData>,
  ) => {
    const now = Date.now();
    let targetMap = bucketMaps.get(bucketKey);
    if (!targetMap) {
      targetMap = new Map<string, DirectMessage>();
      bucketMaps.set(bucketKey, targetMap);
    }
    targetMap.clear();
    snapshot.forEach((docSnap) => {
      const d = docSnap.data();
      const createdAtMs =
        typeof d.createdAt?.toMillis === 'function' ? d.createdAt.toMillis() : now;
      const ageMs = now - createdAtMs;
      if (ageMs > DM_RETENTION_MS) {
        if (ageMs > DM_RETENTION_MS + DM_CLEANUP_BUFFER_MS && !cleanedExpiredIds.has(docSnap.id)) {
          cleanedExpiredIds.add(docSnap.id);
          void deleteDoc(docSnap.ref).catch(() => {});
        }
        return;
      }
      const msg: DirectMessage = {
        id: String(d.id ?? docSnap.id),
        threadId: String(d.threadId ?? ''),
        fromUid: String(d.fromUid ?? ''),
        fromAccountKey: typeof d.fromAccountKey === 'string' && d.fromAccountKey ? d.fromAccountKey : undefined,
        fromName: String(d.fromName ?? '玩家'),
        fromProtagonistId: String(d.fromProtagonistId ?? 'protag_1'),
        toUid: String(d.toUid ?? ''),
        toAccountKey: typeof d.toAccountKey === 'string' && d.toAccountKey ? d.toAccountKey : undefined,
        toName: String(d.toName ?? '玩家'),
        text: String(d.text ?? ''),
        isRead: Boolean(d.isRead),
        createdAtMs,
        pending: Boolean(docSnap.metadata?.hasPendingWrites),
      };
      targetMap!.set(msg.id, msg);
    });
    emitMerged();
  };

  const handleListenerError = (bucketKey: string, error: unknown) => {
    reportedError = true;
    options?.onError?.(formatFriendlyDmError(error));
    try {
      handleFirestoreError(error, OperationType.LIST, `mp_direct_messages:${bucketKey}`);
    } catch {
      // Logged via handleFirestoreError; avoid crashing snapshot teardown
    }
  };

  const unsubs: Unsubscribe[] = [];
  const addSub = (bucketKey: string, field: string, value: string) => {
    const q = query(
      collection(db, 'mp_direct_messages'),
      where(field, '==', value),
      limit(60),
    );
    unsubs.push(
      onSnapshot(
        q,
        (snap) => processSnapshot(bucketKey, snap),
        (error) => handleListenerError(bucketKey, error),
      ),
    );
  };

  if (myUid) {
    addSub('inUid', 'toUid', myUid);
    addSub('outUid', 'fromUid', myUid);
  }
  if (safeAccountKey) {
    addSub('inAcct', 'toAccountKey', safeAccountKey);
    addSub('outAcct', 'fromAccountKey', safeAccountKey);
  }

  return () => {
    for (const unsub of unsubs) {
      unsub();
    }
  };
}

export async function markDirectMessagesRead(msgIds: string[]): Promise<void> {
  const uniqueIds = Array.from(new Set(msgIds.filter(Boolean)));
  if (uniqueIds.length === 0) return;

  await Promise.all(
    uniqueIds.map(async (msgId) => {
      try {
        await updateDoc(doc(db, 'mp_direct_messages', msgId), {
          isRead: true,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore if message was already marked read or expired/removed
      }
    }),
  );
}

// =========================================================
// HEAD-TO-HEAD HISTORY & LINEUP PUNISHMENT RECORD WALL
// =========================================================

export interface HeadToHeadRecord {
  id: string;
  pairKey: string;
  accountA: string;
  accountB: string;
  winnerAccount: string;
  loserAccount: string;
  isTie: boolean;
  isLineupPunish: boolean;
  roomCode: string;
  createdAtMs: number;
}

export type HeadToHeadLastOutcome =
  | 'NONE'
  | 'WIN'
  | 'LOSS'
  | 'TIE'
  | 'SENT_TO_LINEUP'
  | 'PUT_IN_LINEUP';

export interface HeadToHeadSummary {
  totalMatches: number;
  wins: number;
  losses: number;
  ties: number;
  lastOutcome: HeadToHeadLastOutcome;
  lastPlayedAtMs: number;
}

export function buildPairKey(accountKeyA: string, accountKeyB: string): string {
  const sorted = [accountKeyA, accountKeyB].sort();
  return `${sorted[0]}__${sorted[1]}`.slice(0, 100);
}

export async function recordHeadToHeadResult(params: {
  roomCode: string;
  accountA: string;
  accountB: string;
  winnerAccount: string;
  loserAccount: string;
  isTie: boolean;
  isLineupPunish: boolean;
}): Promise<void> {
  if (!params.accountA || !params.accountB || params.accountA === params.accountB) {
    return;
  }
  const code = params.roomCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,8}$/.test(code)) return;
  const docId = params.isLineupPunish ? `${code}_L` : code;
  const ref = doc(db, 'mp_h2h', docId);
  const [sortedA, sortedB] = [params.accountA, params.accountB].sort();
  const pairKey = `${sortedA}__${sortedB}`.slice(0, 100);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists()) return;
      tx.set(ref, {
        id: docId,
        pairKey,
        accountA: sortedA,
        accountB: sortedB,
        winnerAccount: params.isTie ? '' : params.winnerAccount,
        loserAccount: params.isTie ? '' : params.loserAccount,
        isTie: Boolean(params.isTie),
        isLineupPunish: Boolean(params.isLineupPunish),
        roomCode: code,
        createdAt: serverTimestamp(),
      });
    });
  } catch {
    // Non-fatal if duplicate or network issue
  }
}

export async function fetchHeadToHeadSummary(
  myAccountKey: string,
  oppAccountKey: string,
): Promise<HeadToHeadSummary> {
  const empty: HeadToHeadSummary = {
    totalMatches: 0,
    wins: 0,
    losses: 0,
    ties: 0,
    lastOutcome: 'NONE',
    lastPlayedAtMs: 0,
  };
  if (!myAccountKey || !oppAccountKey || myAccountKey === oppAccountKey) {
    return empty;
  }
  const pairKey = buildPairKey(myAccountKey, oppAccountKey);
  try {
    const q = query(
      collection(db, 'mp_h2h'),
      where('pairKey', '==', pairKey),
      limit(60),
    );
    const snap = await getDocs(q);
    if (snap.empty) return empty;

    // Deduplicate rooms where both base and _L docs may exist, preferring the _L (lineup) doc
    const byRoom = new Map<string, HeadToHeadRecord>();
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const rec: HeadToHeadRecord = {
        id: String(d.id ?? docSnap.id),
        pairKey: String(d.pairKey ?? ''),
        accountA: String(d.accountA ?? ''),
        accountB: String(d.accountB ?? ''),
        winnerAccount: String(d.winnerAccount ?? ''),
        loserAccount: String(d.loserAccount ?? ''),
        isTie: Boolean(d.isTie),
        isLineupPunish: Boolean(d.isLineupPunish),
        roomCode: String(d.roomCode ?? ''),
        createdAtMs: typeof d.createdAt?.toMillis === 'function' ? d.createdAt.toMillis() : 0,
      };
      const prev = byRoom.get(rec.roomCode);
      if (!prev || (rec.isLineupPunish && !prev.isLineupPunish)) {
        byRoom.set(rec.roomCode, rec);
      }
    });

    const records = Array.from(byRoom.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
    let wins = 0;
    let losses = 0;
    let ties = 0;
    for (const r of records) {
      if (r.isTie) ties += 1;
      else if (r.winnerAccount === myAccountKey) wins += 1;
      else if (r.loserAccount === myAccountKey) losses += 1;
    }

    const latest = records[0];
    let lastOutcome: HeadToHeadLastOutcome = 'NONE';
    if (latest) {
      if (latest.isTie) {
        lastOutcome = 'TIE';
      } else if (latest.winnerAccount === myAccountKey) {
        lastOutcome = latest.isLineupPunish ? 'SENT_TO_LINEUP' : 'WIN';
      } else {
        lastOutcome = latest.isLineupPunish ? 'PUT_IN_LINEUP' : 'LOSS';
      }
    }

    return {
      totalMatches: records.length,
      wins,
      losses,
      ties,
      lastOutcome,
      lastPlayedAtMs: latest?.createdAtMs ?? 0,
    };
  } catch {
    return empty;
  }
}

export interface LineupWallEntry {
  id: string;
  targetAccountKey: string;
  targetName?: string;
  targetProtagonistId?: string;
  fromAccountKey: string;
  fromName: string;
  fromProtagonistId: string;
  message: string;
  roomCode: string;
  createdAtMs: number;
}

export async function recordLineupWallEntry(params: {
  roomCode: string;
  targetAccountKey: string;
  targetName?: string;
  targetProtagonistId?: string;
  fromAccountKey: string;
  fromName: string;
  fromProtagonistId: string;
  message: string;
}): Promise<LineupWallEntry | null> {
  if (!params.targetAccountKey || !params.fromAccountKey) return null;
  const code = params.roomCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,8}$/.test(code)) return null;
  const entryId = `wall_${code}`;
  const ref = doc(db, 'mp_wall', entryId);
  const safeName = params.fromName.trim().slice(0, 32) || '對手玩家';
  const safeProtagId = params.fromProtagonistId.trim().slice(0, 32) || 'protag_1';
  const safeTargetName = (params.targetName ?? '').trim().slice(0, 32) || '對手玩家';
  const safeTargetProtagId =
    (params.targetProtagonistId ?? '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'protag_1';
  const safeMsg = params.message.trim().slice(0, 120) || '全部排隊打屁股完畢，下次再來挑戰吧！';

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists()) return;
      tx.set(ref, {
        id: entryId,
        targetAccountKey: params.targetAccountKey,
        targetName: safeTargetName,
        targetProtagonistId: safeTargetProtagId,
        fromAccountKey: params.fromAccountKey,
        fromName: safeName,
        fromProtagonistId: safeProtagId,
        message: safeMsg,
        roomCode: code,
        createdAt: serverTimestamp(),
      });
    });
    return {
      id: entryId,
      targetAccountKey: params.targetAccountKey,
      targetName: safeTargetName,
      targetProtagonistId: safeTargetProtagId,
      fromAccountKey: params.fromAccountKey,
      fromName: safeName,
      fromProtagonistId: safeProtagId,
      message: safeMsg,
      roomCode: code,
      createdAtMs: Date.now(),
    };
  } catch {
    return null;
  }
}

function mapWallDoc(docSnap: { id: string; data: () => DocumentData }): LineupWallEntry {
  const d = docSnap.data();
  return {
    id: String(d.id ?? docSnap.id),
    targetAccountKey: String(d.targetAccountKey ?? ''),
    targetName: typeof d.targetName === 'string' && d.targetName ? d.targetName : undefined,
    targetProtagonistId:
      typeof d.targetProtagonistId === 'string' && d.targetProtagonistId
        ? d.targetProtagonistId
        : undefined,
    fromAccountKey: String(d.fromAccountKey ?? ''),
    fromName: String(d.fromName ?? '對手玩家'),
    fromProtagonistId: String(d.fromProtagonistId ?? 'protag_1'),
    message: String(d.message ?? ''),
    roomCode: String(d.roomCode ?? ''),
    createdAtMs:
      typeof d.createdAt?.toMillis === 'function' ? d.createdAt.toMillis() : Date.now(),
  };
}

export function subscribeLineupWall(
  targetAccountKey: string,
  onUpdate: (entries: LineupWallEntry[]) => void,
): Unsubscribe {
  if (!targetAccountKey) {
    onUpdate([]);
    return () => {};
  }
  const q = query(
    collection(db, 'mp_wall'),
    where('targetAccountKey', '==', targetAccountKey),
    limit(40),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: LineupWallEntry[] = [];
      snapshot.forEach((docSnap) => {
        rows.push(mapWallDoc(docSnap));
      });
      rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(rows);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'mp_wall');
    },
  );
}

export function subscribeSentLineupWall(
  fromAccountKey: string,
  onUpdate: (entries: LineupWallEntry[]) => void,
): Unsubscribe {
  if (!fromAccountKey) {
    onUpdate([]);
    return () => {};
  }
  const q = query(
    collection(db, 'mp_wall'),
    where('fromAccountKey', '==', fromAccountKey),
    limit(40),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: LineupWallEntry[] = [];
      snapshot.forEach((docSnap) => {
        rows.push(mapWallDoc(docSnap));
      });
      rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(rows);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'mp_wall');
    },
  );
}

export async function fetchPlayerLineupWalls(accountKey: string): Promise<{
  sent: LineupWallEntry[];
  received: LineupWallEntry[];
}> {
  if (!accountKey) {
    return { sent: [], received: [] };
  }
  try {
    const sentQ = query(
      collection(db, 'mp_wall'),
      where('fromAccountKey', '==', accountKey),
      limit(40),
    );
    const receivedQ = query(
      collection(db, 'mp_wall'),
      where('targetAccountKey', '==', accountKey),
      limit(40),
    );
    const [sentSnap, receivedSnap] = await Promise.all([
      getDocs(sentQ),
      getDocs(receivedQ),
    ]);
    const sent: LineupWallEntry[] = [];
    sentSnap.forEach((docSnap) => sent.push(mapWallDoc(docSnap)));
    sent.sort((a, b) => b.createdAtMs - a.createdAtMs);

    const received: LineupWallEntry[] = [];
    receivedSnap.forEach((docSnap) => received.push(mapWallDoc(docSnap)));
    received.sort((a, b) => b.createdAtMs - a.createdAtMs);

    return { sent, received };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'mp_wall');
    return { sent: [], received: [] };
  }
}

export type UsernameClaimResult =
  | { ok: true; accountKey: string }
  | { ok: false; reason: 'TAKEN' | 'INVALID' | 'ERROR'; message?: string };

/**
 * Atomically reserves a normalized account hash in `/mp_usernames/{accountKey}`
 * so duplicate account names cannot be registered across devices or browsers.
 */
export async function claimAccountUsername(rawUsername: string): Promise<UsernameClaimResult> {
  const accountKey = normalizeAccountKey(rawUsername);
  if (!accountKey || accountKey.length < 4 || accountKey.length > 48) {
    return { ok: false, reason: 'INVALID' };
  }
  const ref = doc(db, 'mp_usernames', accountKey);
  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists()) {
        return 'TAKEN' as const;
      }
      tx.set(ref, {
        accountKey,
        createdAt: serverTimestamp(),
      });
      return 'CLAIMED' as const;
    });
    if (result === 'TAKEN') {
      return { ok: false, reason: 'TAKEN' };
    }
    return { ok: true, accountKey };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    // If another device won the race right before commit, Firestore denies overwrite (update forbidden)
    if (msg.toLowerCase().includes('already exists') || msg.toLowerCase().includes('permission')) {
      try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          return { ok: false, reason: 'TAKEN' };
        }
      } catch {
        // Fall through
      }
    }
    handleFirestoreError(error, OperationType.CREATE, `mp_usernames/${accountKey}`);
    return { ok: false, reason: 'ERROR', message: msg };
  }
}

/**
 * Best-effort idempotent reservation for pre-existing accounts when logging in
 * or restoring a session. Only writes when the claim document does not exist.
 */
export async function ensureAccountUsernameClaimed(rawUsername: string): Promise<void> {
  const accountKey = normalizeAccountKey(rawUsername);
  if (!accountKey || accountKey.length < 4 || accountKey.length > 48) return;
  const ref = doc(db, 'mp_usernames', accountKey);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) return;
    await setDoc(ref, {
      accountKey,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal: race condition or offline
  }
}

/**
 * Owner-only helper to release a deleted test account's username reservation.
 */
export async function releaseAccountUsernameClaim(rawUsername: string): Promise<void> {
  const accountKey = normalizeAccountKey(rawUsername);
  if (!accountKey || accountKey.length < 4 || accountKey.length > 48) return;
  const ref = doc(db, 'mp_usernames', accountKey);
  try {
    await deleteDoc(ref);
  } catch (error) {
    console.warn('Failed to release username claim:', error);
  }
}

// -----------------------------------------------------------------------------
// Cross-device per-stage player progress persistence (Collection: mp_player_progress)
// Keyed strictly by non-reversible normalized account hash (zero PII stored).
// -----------------------------------------------------------------------------

const utf8Encoder = new TextEncoder();

function utf8ByteLength(str: string): number {
  return utf8Encoder.encode(str).length;
}

function clampInt(value: unknown, min: number, max: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function normalizeProtagonistIdForCloud(rawId: unknown): string {
  const resolved = getProtagonistById(typeof rawId === 'string' ? rawId : '').id;
  return /^[a-zA-Z0-9_-]{1,32}$/.test(resolved) ? resolved : 'protag_1';
}

function sanitizeBossStatsForCloud(
  raw: Record<string, BossRecordStats> | null | undefined,
): Record<string, BossRecordStats> {
  const result: Record<string, BossRecordStats> = {};
  if (!raw || typeof raw !== 'object') return result;
  for (const [key, stat] of Object.entries(raw)) {
    if (!key || !/^[a-zA-Z0-9_-]{1,40}$/.test(key) || !stat || typeof stat !== 'object') {
      continue;
    }
    const clean: BossRecordStats = {
      wins: clampInt(stat.wins, 0, 100000),
      losses: clampInt(stat.losses, 0, 100000),
      spankedBoss: clampInt(stat.spankedBoss, 0, 100000),
      spankedByBoss: clampInt(stat.spankedByBoss, 0, 100000),
      ultimateSpankedBoss: clampInt(stat.ultimateSpankedBoss, 0, 100000),
      ultimateSpankedByBoss: clampInt(stat.ultimateSpankedByBoss, 0, 100000),
    };
    if (
      clean.wins > 0 ||
      clean.losses > 0 ||
      clean.spankedBoss > 0 ||
      clean.spankedByBoss > 0 ||
      (clean.ultimateSpankedBoss ?? 0) > 0 ||
      (clean.ultimateSpankedByBoss ?? 0) > 0
    ) {
      result[key] = clean;
    }
  }
  return result;
}

const PUNISH_SEVERITY: Record<ProtagonistPunishStatus, number> = {
  NORMAL: 0,
  PUNISHED: 1,
  ULTIMATE_PUNISHED: 2,
};

function sanitizePunishMapForCloud(
  raw: Record<string, ProtagonistPunishStatus> | null | undefined,
): Record<string, ProtagonistPunishStatus> {
  const result: Record<string, ProtagonistPunishStatus> = {};
  if (!raw || typeof raw !== 'object') return result;
  for (const [key, val] of Object.entries(raw)) {
    if (!key || !/^[a-zA-Z0-9_-]{1,32}$/.test(key)) continue;
    if (val === 'PUNISHED' || val === 'ULTIMATE_PUNISHED') {
      result[key] = val;
    }
  }
  return result;
}

function mergePunishMapsForCloud(
  existing: Record<string, ProtagonistPunishStatus>,
  incoming: Record<string, ProtagonistPunishStatus>,
): Record<string, ProtagonistPunishStatus> {
  const result: Record<string, ProtagonistPunishStatus> = { ...sanitizePunishMapForCloud(existing) };
  for (const [key, val] of Object.entries(sanitizePunishMapForCloud(incoming))) {
    const prev = result[key] ?? 'NORMAL';
    if (PUNISH_SEVERITY[val] > PUNISH_SEVERITY[prev]) {
      result[key] = val;
    }
  }
  return result;
}

function sanitizeClearedStageIdsForCloud(
  ids: readonly string[] | null | undefined,
  bossStats: Record<string, BossRecordStats>,
): string[] {
  const set = new Set<string>();
  for (const id of ids ?? []) {
    if (typeof id === 'string' && id.trim().length > 0 && id.trim().length <= 40) {
      set.add(id.trim());
    }
  }
  for (const boss of BOSS_PROFILES) {
    if ((bossStats[boss.id]?.wins ?? 0) > 0) {
      set.add(boss.id);
    }
  }
  return Array.from(set).slice(0, 32);
}

function sanitizeStatsBaselineForCloud(
  raw: Partial<AggregateStatsTotals> | null | undefined,
): AggregateStatsTotals {
  return {
    totalWins: clampInt(raw?.totalWins, 0, 1000000),
    totalLosses: clampInt(raw?.totalLosses, 0, 1000000),
    totalSpankedBoss: clampInt(raw?.totalSpankedBoss, 0, 1000000),
    totalSpankedByBoss: clampInt(raw?.totalSpankedByBoss, 0, 1000000),
    totalUltimateSpankedBoss: clampInt(raw?.totalUltimateSpankedBoss, 0, 1000000),
    totalUltimateSpankedByBoss: clampInt(raw?.totalUltimateSpankedByBoss, 0, 1000000),
  };
}

function serializeBoundedJson(value: unknown, maxBytes: number): string {
  const str = JSON.stringify(value);
  return utf8ByteLength(str) <= maxBytes ? str : '{}';
}

function serializeHistoryForCloud(history: SheetMatchRecord[], maxBytes = 22000): string {
  const list = history.slice(0, 40).map((item) => ({
    id: String(item.id ?? '').slice(0, 64),
    timestamp: String(item.timestamp ?? '').slice(0, 40),
    recordedAt: item.recordedAt ? String(item.recordedAt).slice(0, 40) : undefined,
    mode: item.mode,
    opponentName: String(item.opponentName ?? '').slice(0, 32),
    result: item.result,
    bankruptPunished: Boolean(item.bankruptPunished),
    isUltimatePunishment: item.isUltimatePunishment ? true : undefined,
    heartsRemaining:
      typeof item.heartsRemaining === 'number' && Number.isFinite(item.heartsRemaining)
        ? clampInt(item.heartsRemaining, 0, 20)
        : undefined,
    correctCount:
      typeof item.correctCount === 'number' && Number.isFinite(item.correctCount)
        ? clampInt(item.correctCount, 0, 100)
        : undefined,
    cashAfter: 0,
    tauntComment: String(item.tauntComment ?? '').slice(0, 160),
    failedQuestions: item.failedQuestions ? String(item.failedQuestions).slice(0, 300) : undefined,
  }));

  while (list.length > 0) {
    const encoded = JSON.stringify(list);
    if (utf8ByteLength(encoded) <= maxBytes) return encoded;
    list.pop();
  }
  return '[]';
}

function safeParseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export interface CloudPlayerProgress {
  accountKey: string;
  selectedProtagonistId: string;
  bossStats: Record<string, BossRecordStats>;
  clearedStageIds: string[];
  protagonistPunishMap: Record<string, ProtagonistPunishStatus>;
  statsBaselineOffset: AggregateStatsTotals;
  history: SheetMatchRecord[];
  allDefeatedCount: number;
  highestUnlockedStage: number;
  totalWins: number;
  totalLosses: number;
  totalSpankedBoss: number;
  totalSpankedByBoss: number;
  totalUltimateSpankedBoss: number;
  totalUltimateSpankedByBoss: number;
}

export interface SavePlayerProgressParams {
  username: string;
  selectedProtagonistId: string;
  bossStats: Record<string, BossRecordStats>;
  clearedStageIds: string[];
  protagonistPunishMap: Record<string, ProtagonistPunishStatus>;
  statsBaselineOffset: AggregateStatsTotals;
  history: SheetMatchRecord[];
  allDefeatedCount: number;
  highestUnlockedStage: number;
  totalWins: number;
  totalLosses: number;
  totalSpankedBoss: number;
  totalSpankedByBoss: number;
  totalUltimateSpankedBoss: number;
  totalUltimateSpankedByBoss: number;
  resetPunishMap?: boolean;
}

function parseCloudProgressDoc(
  data: DocumentData,
  fallbackAccountKey: string,
): CloudPlayerProgress {
  const rawBossStats = safeParseJson<Record<string, BossRecordStats>>(data.bossStatsJson, {});
  const bossStats = sanitizeBossStatsForCloud(rawBossStats);
  const rawCleared = Array.isArray(data.clearedStageIds)
    ? data.clearedStageIds.filter((x): x is string => typeof x === 'string')
    : [];
  const clearedStageIds = sanitizeClearedStageIdsForCloud(rawCleared, bossStats);
  const rawPunish = safeParseJson<Record<string, ProtagonistPunishStatus>>(
    data.protagonistPunishJson,
    {},
  );
  const protagonistPunishMap = sanitizePunishMapForCloud(rawPunish);
  const rawBaseline = safeParseJson<Partial<AggregateStatsTotals>>(
    data.statsBaselineJson,
    emptyAggregateStatsTotals(),
  );
  const statsBaselineOffset = sanitizeStatsBaselineForCloud(rawBaseline);
  const rawHistory = safeParseJson<unknown>(data.historyJson, []);
  const history = Array.isArray(rawHistory)
    ? (rawHistory.filter((item) => item && typeof item === 'object' && 'id' in item) as SheetMatchRecord[]).slice(0, 40)
    : [];

  return {
    accountKey: typeof data.accountKey === 'string' ? data.accountKey : fallbackAccountKey,
    selectedProtagonistId: normalizeProtagonistIdForCloud(data.selectedProtagonistId),
    bossStats,
    clearedStageIds,
    protagonistPunishMap,
    statsBaselineOffset,
    history,
    allDefeatedCount: clampInt(data.allDefeatedCount, 0, 100000),
    highestUnlockedStage: clampInt(
      Math.max(
        Number(data.highestUnlockedStage) || 1,
        computeHighestUnlockedStage(bossStats, clearedStageIds),
      ),
      1,
      11,
    ),
    totalWins: clampInt(data.totalWins, 0, 1000000),
    totalLosses: clampInt(data.totalLosses, 0, 1000000),
    totalSpankedBoss: clampInt(data.totalSpankedBoss, 0, 1000000),
    totalSpankedByBoss: clampInt(data.totalSpankedByBoss, 0, 1000000),
    totalUltimateSpankedBoss: clampInt(data.totalUltimateSpankedBoss, 0, 1000000),
    totalUltimateSpankedByBoss: clampInt(data.totalUltimateSpankedByBoss, 0, 1000000),
  };
}

function buildReconciledTotals(
  mergedBossStats: Record<string, BossRecordStats>,
  a: {
    totalWins: number;
    totalLosses: number;
    totalSpankedBoss: number;
    totalSpankedByBoss: number;
    totalUltimateSpankedBoss: number;
    totalUltimateSpankedByBoss: number;
  },
  b: {
    totalWins: number;
    totalLosses: number;
    totalSpankedBoss: number;
    totalSpankedByBoss: number;
    totalUltimateSpankedBoss: number;
    totalUltimateSpankedByBoss: number;
  },
): {
  totals: AggregateStatsTotals;
  statsBaselineOffset: AggregateStatsTotals;
} {
  const agg = computeAggregateStats(mergedBossStats);
  const totals: AggregateStatsTotals = {
    totalWins: clampInt(Math.max(a.totalWins, b.totalWins, agg.totalWins), 0, 1000000),
    totalLosses: clampInt(Math.max(a.totalLosses, b.totalLosses, agg.totalLosses), 0, 1000000),
    totalSpankedBoss: clampInt(
      Math.max(a.totalSpankedBoss, b.totalSpankedBoss, agg.totalSpankedBoss),
      0,
      1000000,
    ),
    totalSpankedByBoss: clampInt(
      Math.max(a.totalSpankedByBoss, b.totalSpankedByBoss, agg.totalSpankedByBoss),
      0,
      1000000,
    ),
    totalUltimateSpankedBoss: clampInt(
      Math.max(a.totalUltimateSpankedBoss, b.totalUltimateSpankedBoss, agg.totalUltimateSpankedBoss),
      0,
      1000000,
    ),
    totalUltimateSpankedByBoss: clampInt(
      Math.max(
        a.totalUltimateSpankedByBoss,
        b.totalUltimateSpankedByBoss,
        agg.totalUltimateSpankedByBoss,
      ),
      0,
      1000000,
    ),
  };
  const statsBaselineOffset: AggregateStatsTotals = {
    totalWins: Math.max(0, totals.totalWins - agg.totalWins),
    totalLosses: Math.max(0, totals.totalLosses - agg.totalLosses),
    totalSpankedBoss: Math.max(0, totals.totalSpankedBoss - agg.totalSpankedBoss),
    totalSpankedByBoss: Math.max(0, totals.totalSpankedByBoss - agg.totalSpankedByBoss),
    totalUltimateSpankedBoss: Math.max(
      0,
      totals.totalUltimateSpankedBoss - agg.totalUltimateSpankedBoss,
    ),
    totalUltimateSpankedByBoss: Math.max(
      0,
      totals.totalUltimateSpankedByBoss - agg.totalUltimateSpankedByBoss,
    ),
  };
  return { totals, statsBaselineOffset };
}

export function toSavePlayerProgressParams(
  account: PlayerAccountRecord,
  options?: { resetPunishMap?: boolean },
): SavePlayerProgressParams {
  return {
    username: account.username,
    selectedProtagonistId: normalizeProtagonistIdForCloud(account.selectedProtagonistId),
    bossStats: account.bossStats ?? {},
    clearedStageIds: Array.isArray(account.clearedStageIds) ? account.clearedStageIds : [],
    protagonistPunishMap: account.protagonistPunishMap ?? {},
    statsBaselineOffset: account.statsBaselineOffset ?? emptyAggregateStatsTotals(),
    history: Array.isArray(account.history) ? account.history : [],
    allDefeatedCount: clampInt(account.allDefeatedCount, 0, 100000),
    highestUnlockedStage: clampInt(account.highestUnlockedStage || 1, 1, 11),
    totalWins: clampInt(account.totalWins, 0, 1000000),
    totalLosses: clampInt(account.totalLosses, 0, 1000000),
    totalSpankedBoss: clampInt(account.totalSpankedBoss, 0, 1000000),
    totalSpankedByBoss: clampInt(account.totalSpankedByBoss, 0, 1000000),
    totalUltimateSpankedBoss: clampInt(account.totalUltimateSpankedBoss, 0, 1000000),
    totalUltimateSpankedByBoss: clampInt(account.totalUltimateSpankedByBoss, 0, 1000000),
    resetPunishMap: options?.resetPunishMap,
  };
}

export function hasAnyAccountProgress(account: PlayerAccountRecord): boolean {
  return (
    Object.keys(account.bossStats ?? {}).length > 0 ||
    (account.clearedStageIds?.length ?? 0) > 0 ||
    (account.history?.length ?? 0) > 0 ||
    (account.totalWins ?? 0) > 0 ||
    (account.totalLosses ?? 0) > 0 ||
    (account.totalSpankedBoss ?? 0) > 0 ||
    (account.totalSpankedByBoss ?? 0) > 0 ||
    (account.totalUltimateSpankedBoss ?? 0) > 0 ||
    (account.totalUltimateSpankedByBoss ?? 0) > 0 ||
    (account.allDefeatedCount ?? 0) > 0 ||
    Object.values(account.protagonistPunishMap ?? {}).some((v) => v !== 'NORMAL')
  );
}

export function mergeCloudProgressIntoAccount(
  account: PlayerAccountRecord,
  cloud: CloudPlayerProgress,
): { merged: PlayerAccountRecord; cloudAddedData: boolean; localAheadOfCloud: boolean } {
  const localBossStats = sanitizeBossStatsForCloud(account.bossStats);
  const mergedBossStats = mergeBossStatsMaps(localBossStats, cloud.bossStats);
  const mergedCleared = sanitizeClearedStageIdsForCloud(
    [...(account.clearedStageIds ?? []), ...cloud.clearedStageIds],
    mergedBossStats,
  );
  const mergedHistory = mergeMatchHistories(account.history ?? [], cloud.history, 40);
  const localTotals: AggregateStatsTotals = {
    totalWins: clampInt(account.totalWins, 0, 1000000),
    totalLosses: clampInt(account.totalLosses, 0, 1000000),
    totalSpankedBoss: clampInt(account.totalSpankedBoss, 0, 1000000),
    totalSpankedByBoss: clampInt(account.totalSpankedByBoss, 0, 1000000),
    totalUltimateSpankedBoss: clampInt(account.totalUltimateSpankedBoss, 0, 1000000),
    totalUltimateSpankedByBoss: clampInt(account.totalUltimateSpankedByBoss, 0, 1000000),
  };
  const { totals, statsBaselineOffset } = buildReconciledTotals(mergedBossStats, localTotals, cloud);
  const localPunish = sanitizePunishMapForCloud(account.protagonistPunishMap);
  const mergedPunish =
    Object.keys(localPunish).length > 0
      ? mergePunishMapsForCloud(localPunish, cloud.protagonistPunishMap)
      : { ...cloud.protagonistPunishMap };
  const mergedAllDefeated = Math.max(
    clampInt(account.allDefeatedCount, 0, 100000),
    cloud.allDefeatedCount,
  );
  const mergedHighestStage = clampInt(
    Math.max(
      account.highestUnlockedStage || 1,
      cloud.highestUnlockedStage,
      computeHighestUnlockedStage(mergedBossStats, mergedCleared),
    ),
    1,
    11,
  );

  const localBossJson = JSON.stringify(localBossStats);
  const cloudBossJson = JSON.stringify(cloud.bossStats);
  const mergedBossJson = JSON.stringify(mergedBossStats);

  const cloudAddedData =
    mergedBossJson !== localBossJson ||
    mergedCleared.length > sanitizeClearedStageIdsForCloud(account.clearedStageIds, localBossStats).length ||
    mergedHistory.length > (account.history?.length ?? 0) ||
    mergedAllDefeated > clampInt(account.allDefeatedCount, 0, 100000) ||
    mergedHighestStage > clampInt(account.highestUnlockedStage || 1, 1, 11) ||
    totals.totalWins > localTotals.totalWins ||
    totals.totalLosses > localTotals.totalLosses ||
    totals.totalSpankedBoss > localTotals.totalSpankedBoss ||
    totals.totalSpankedByBoss > localTotals.totalSpankedByBoss ||
    totals.totalUltimateSpankedBoss > localTotals.totalUltimateSpankedBoss ||
    totals.totalUltimateSpankedByBoss > localTotals.totalUltimateSpankedByBoss ||
    (Object.keys(localPunish).length === 0 && Object.keys(cloud.protagonistPunishMap).length > 0);

  const localAheadOfCloud =
    mergedBossJson !== cloudBossJson ||
    mergedCleared.length > cloud.clearedStageIds.length ||
    mergedHistory.length > cloud.history.length ||
    mergedAllDefeated > cloud.allDefeatedCount ||
    mergedHighestStage > cloud.highestUnlockedStage ||
    totals.totalWins > cloud.totalWins ||
    totals.totalLosses > cloud.totalLosses ||
    totals.totalSpankedBoss > cloud.totalSpankedBoss ||
    totals.totalSpankedByBoss > cloud.totalSpankedByBoss ||
    totals.totalUltimateSpankedBoss > cloud.totalUltimateSpankedBoss ||
    totals.totalUltimateSpankedByBoss > cloud.totalUltimateSpankedByBoss;

  const merged: PlayerAccountRecord = {
    ...account,
    selectedProtagonistId:
      account.selectedProtagonistId && /^protag_\d+$/.test(account.selectedProtagonistId)
        ? account.selectedProtagonistId
        : cloud.selectedProtagonistId,
    bossStats: mergedBossStats,
    clearedStageIds: mergedCleared,
    protagonistPunishMap: mergedPunish,
    statsBaselineOffset,
    statsSeparatedV2: true,
    history: mergedHistory,
    allDefeatedCount: mergedAllDefeated,
    highestUnlockedStage: mergedHighestStage,
    totalWins: totals.totalWins,
    totalLosses: totals.totalLosses,
    totalSpankedBoss: totals.totalSpankedBoss,
    totalSpankedByBoss: totals.totalSpankedByBoss,
    totalUltimateSpankedBoss: totals.totalUltimateSpankedBoss,
    totalUltimateSpankedByBoss: totals.totalUltimateSpankedByBoss,
  };

  return { merged, cloudAddedData, localAheadOfCloud };
}

export async function fetchPlayerProgressFromFirestore(
  rawUsername: string,
): Promise<CloudPlayerProgress | null> {
  const accountKey = normalizeAccountKey(rawUsername);
  if (!accountKey || accountKey.length < 4 || accountKey.length > 48) return null;
  try {
    const snap = await getDoc(doc(db, 'mp_player_progress', accountKey));
    if (!snap.exists()) return null;
    return parseCloudProgressDoc(snap.data(), accountKey);
  } catch (error) {
    console.warn('Failed to fetch cloud player progress:', error);
    return null;
  }
}

export async function savePlayerProgressToFirestore(
  params: SavePlayerProgressParams,
): Promise<boolean> {
  const accountKey = normalizeAccountKey(params.username);
  if (!accountKey || accountKey.length < 4 || accountKey.length > 48) return false;
  const ref = doc(db, 'mp_player_progress', accountKey);
  const incomingBossStats = sanitizeBossStatsForCloud(params.bossStats);
  const incomingPunish = sanitizePunishMapForCloud(params.protagonistPunishMap);
  const incomingCleared = sanitizeClearedStageIdsForCloud(
    params.clearedStageIds,
    incomingBossStats,
  );
  const incomingTotals: AggregateStatsTotals = {
    totalWins: clampInt(params.totalWins, 0, 1000000),
    totalLosses: clampInt(params.totalLosses, 0, 1000000),
    totalSpankedBoss: clampInt(params.totalSpankedBoss, 0, 1000000),
    totalSpankedByBoss: clampInt(params.totalSpankedByBoss, 0, 1000000),
    totalUltimateSpankedBoss: clampInt(params.totalUltimateSpankedBoss, 0, 1000000),
    totalUltimateSpankedByBoss: clampInt(params.totalUltimateSpankedByBoss, 0, 1000000),
  };

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      const existing = snap.exists() ? parseCloudProgressDoc(snap.data(), accountKey) : null;

      const mergedBossStats = existing
        ? sanitizeBossStatsForCloud(mergeBossStatsMaps(existing.bossStats, incomingBossStats))
        : incomingBossStats;
      const mergedCleared = sanitizeClearedStageIdsForCloud(
        existing ? [...existing.clearedStageIds, ...incomingCleared] : incomingCleared,
        mergedBossStats,
      );
      const mergedPunish = params.resetPunishMap
        ? incomingPunish
        : existing
          ? mergePunishMapsForCloud(existing.protagonistPunishMap, incomingPunish)
          : incomingPunish;
      const mergedHistory = existing
        ? mergeMatchHistories(existing.history, params.history, 40)
        : mergeMatchHistories(params.history, [], 40);

      const { totals, statsBaselineOffset } = buildReconciledTotals(
        mergedBossStats,
        incomingTotals,
        existing ?? emptyAggregateStatsTotals(),
      );

      const payload = {
        selectedProtagonistId: normalizeProtagonistIdForCloud(params.selectedProtagonistId),
        bossStatsJson: serializeBoundedJson(mergedBossStats, 15000),
        clearedStageIds: mergedCleared,
        protagonistPunishJson: serializeBoundedJson(mergedPunish, 1900),
        statsBaselineJson: serializeBoundedJson(statsBaselineOffset, 900),
        historyJson: serializeHistoryForCloud(mergedHistory, 22000),
        allDefeatedCount: clampInt(
          Math.max(existing?.allDefeatedCount ?? 0, params.allDefeatedCount),
          0,
          100000,
        ),
        highestUnlockedStage: clampInt(
          Math.max(
            existing?.highestUnlockedStage ?? 1,
            params.highestUnlockedStage,
            computeHighestUnlockedStage(mergedBossStats, mergedCleared),
          ),
          1,
          11,
        ),
        totalWins: totals.totalWins,
        totalLosses: totals.totalLosses,
        totalSpankedBoss: totals.totalSpankedBoss,
        totalSpankedByBoss: totals.totalSpankedByBoss,
        totalUltimateSpankedBoss: totals.totalUltimateSpankedBoss,
        totalUltimateSpankedByBoss: totals.totalUltimateSpankedByBoss,
        updatedAt: serverTimestamp(),
      };

      if (snap.exists()) {
        tx.update(ref, payload);
      } else {
        tx.set(ref, {
          accountKey,
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
    });
    return true;
  } catch (error) {
    console.warn('Failed to save cloud player progress:', error);
    return false;
  }
}

