import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  BOSS_PROFILES,
  type BossRecordStats,
  type ProtagonistPunishStatus,
} from '../shared/gameData';
import { getProtagonistById } from '../clientAssets';

export const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
export const DEFAULT_SHEET_TAB_NAME = '玩家統計比較';
export const DEFAULT_MATCH_LOG_TAB_NAME = '對戰與懲罰紀錄';
export const DEFAULT_LINEUP_LOG_TAB_NAME = '排隊打屁股紀錄';
export const SHEET_LINK_STORAGE_KEY = 'math_quiz_sheet_link_v1';
export const LOCAL_ACCOUNTS_STORAGE_KEY = 'math_quiz_local_accounts_v1';
export const PLAYER_SYNC_URL_STORAGE_KEY = 'math_quiz_apps_script_url_v1';

export const OWNER_ADMIN_EMAIL =
  (import.meta.env.VITE_ADMIN_EMAIL as string | undefined)?.trim().toLowerCase() ||
  'baa000123456@gmail.com';

export const EDUCATION_LEVELS = [
  '國小',
  '國中',
  '高中職',
  '大學',
  '大學以上',
] as const;
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];

export const STUDY_STATUSES = ['正在就讀', '已經畢業'] as const;
export type StudyStatus = (typeof STUDY_STATUSES)[number];

export const GENDER_OPTIONS = ['生理男', '生理女'] as const;
export type GenderOption = (typeof GENDER_OPTIONS)[number];

export interface SheetMatchRecord {
  id: string;
  timestamp: string;
  recordedAt?: string;
  mode: '國小數學關卡' | '關主挑戰' | '真人連線';
  opponentName: string;
  result: 'WIN' | 'LOSS' | 'TIE';
  bankruptPunished: boolean;
  isUltimatePunishment?: boolean;
  heartsRemaining?: number;
  correctCount?: number;
  cashAfter: number;
  tauntComment: string;
  failedQuestions?: string;
}

export type PunishmentStatus = '無懲罰' | '普通懲罰' | '終極懲罰';

export interface SheetMatchLogEntry {
  matchId: string;
  recordedAt: string;
  username: string;
  nickname: string;
  educationLevel: EducationLevel;
  studyStatus: StudyStatus;
  gender: GenderOption;
  mode: '國小數學關卡' | '關主挑戰' | '真人連線';
  opponentName: string;
  result: 'WIN' | 'LOSS' | 'TIE';
  bankruptPunished: boolean;
  isUltimatePunishment: boolean;
  punishmentStatus: PunishmentStatus;
  spankDetail: string;
  cashAfter: number;
  tauntComment: string;
  failedQuestions: string;
  rowIndex?: number;
}

export interface SheetLineupLogEntry {
  id: string;
  recordedAt: string;
  roomCode: string;
  fromAccountKey: string;
  fromName: string;
  fromProtagonistId: string;
  targetAccountKey: string;
  targetName: string;
  targetProtagonistId: string;
  message: string;
  createdAtMs: number;
  rowIndex?: number;
}

export interface AggregateStatsTotals {
  totalWins: number;
  totalLosses: number;
  totalSpankedBoss: number;
  totalSpankedByBoss: number;
  totalUltimateSpankedBoss: number;
  totalUltimateSpankedByBoss: number;
}

export interface PlayerAccountRecord {
  username: string;
  passwordHash: string;
  nickname: string;
  instagram?: string;
  educationLevel: EducationLevel;
  studyStatus: StudyStatus;
  gender: GenderOption;
  selectedProtagonistId: string;
  cash: number;
  allDefeatedCount?: number;
  clearedStageIds?: string[];
  totalWins: number;
  totalLosses: number;
  totalSpankedBoss: number;
  totalSpankedByBoss: number;
  totalUltimateSpankedBoss?: number;
  totalUltimateSpankedByBoss?: number;
  statsBaselineOffset?: AggregateStatsTotals;
  statsSeparatedV2?: boolean;
  highestUnlockedStage: number;
  bossCashMap: Record<string, number>;
  bossStats: Record<string, BossRecordStats>;
  protagonistPunishMap?: Record<string, ProtagonistPunishStatus>;
  history: SheetMatchRecord[];
  createdAt: string;
  updatedAt: string;
  rowIndex?: number;
}

export interface SheetConnectionInfo {
  spreadsheetId: string;
  title: string;
  sheetName: string;
  spreadsheetUrl: string;
}

export const ACTIVE_ACCOUNT_STORAGE_KEY = 'math_quiz_active_username_v1';
export const LAST_USED_USERNAME_KEY = 'math_quiz_last_username_v1';

// Clean human-readable spreadsheet columns for the owner (no password hashes).
export const SHEET_HEADERS = [
  '帳號',
  '暱稱',
  '學歷',
  '就學狀態',
  '性別',
  '出戰角色',
  '全員失敗次數',
  '總通關場',
  '總失敗場',
  '通關率',
  '打屁股次數',
  '被打屁股次數',
  '終極打屁股次數',
  '被終極打屁股次數',
  '最高突破關卡',
  '建立時間',
  '最後更新時間',
  '安全驗證',
  '社群帳號',
] as const;

export const MATCH_LOG_HEADERS = [
  '紀錄ID',
  '測驗時間',
  '玩家帳號',
  '玩家暱稱',
  '學歷',
  '就學狀態',
  '性別',
  '出戰角色',
  '挑戰模式',
  '關主老師',
  '測驗結果',
  '懲罰狀態',
  '懲罰明細',
  '剩餘愛心數',
  '測驗紀錄／評語',
  '失敗題目',
] as const;

export const LINEUP_LOG_HEADERS = [
  '紀錄ID',
  '紀錄時間',
  '房號',
  '執行者帳號代碼',
  '執行者暱稱',
  '執行者角色',
  '被送進帳號代碼',
  '被送進暱稱',
  '被送進角色',
  '懲罰留言',
] as const;

// OAuth access token is kept strictly in JS memory (never localStorage/sessionStorage).
let cachedAccessToken: string | null = null;
type AuthListener = (user: User | null, hasToken: boolean) => void;
const authListeners = new Set<AuthListener>();

function getFirebaseAuthInstance(): Auth {
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return getAuth(app);
}

function notifyAuthListeners(explicitUser?: User | null): void {
  const auth = getFirebaseAuthInstance();
  const user = explicitUser !== undefined ? explicitUser : auth.currentUser;
  const hasToken = Boolean(user && cachedAccessToken);
  for (const listener of authListeners) {
    listener(user, hasToken);
  }
}

export function getCachedGoogleAccessToken(): string | null {
  return cachedAccessToken;
}

export function isAuthorizedOwnerEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === OWNER_ADMIN_EMAIL;
}

export function subscribeGoogleAuth(onUserChange: AuthListener): () => void {
  const auth = getFirebaseAuthInstance();
  authListeners.add(onUserChange);
  const unsub = onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedAccessToken = null;
    }
    notifyAuthListeners(user);
  });
  return () => {
    authListeners.delete(onUserChange);
    unsub();
  };
}

export async function signInWithGoogleSheets(): Promise<{ user: User; accessToken: string }> {
  const auth = getFirebaseAuthInstance();
  const provider = new GoogleAuthProvider();
  provider.addScope(SHEETS_SCOPE);
  provider.setCustomParameters({
    prompt: 'consent',
  });

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const token = credential?.accessToken ?? null;
  if (!token) {
    throw new Error('未能取得 Google 試算表存取授權，請重新登入並勾選試算表權限。');
  }
  cachedAccessToken = token;
  notifyAuthListeners(result.user);
  return { user: result.user, accessToken: token };
}

export async function signOutGoogleSheets(): Promise<void> {
  cachedAccessToken = null;
  const auth = getFirebaseAuthInstance();
  await signOut(auth);
  notifyAuthListeners(null);
}

export function parseSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }
  if (/^[a-zA-Z0-9-_]{15,120}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export class SheetsApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
  }
}

async function sheetsFetch<T>(
  url: string,
  token: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    notifyAuthListeners();
    throw new SheetsApiError(401, 'Google 授權已過期，請重新點擊 Google 登入按鈕。');
  }

  if (!res.ok) {
    let detail = `試算表 API 發生錯誤（HTTP ${res.status}）`;
    try {
      const errBody = (await res.json()) as { error?: { message?: string } };
      if (errBody?.error?.message) {
        detail = errBody.error.message;
      }
    } catch {
      // Ignore parse error
    }
    throw new SheetsApiError(res.status, detail);
  }

  return (await res.json()) as T;
}

function sanitizeSheetCellText(value: string): string {
  const str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

const TAIPEI_DATE_TIME_FORMATTER = new Intl.DateTimeFormat('zh-TW', {
  timeZone: 'Asia/Taipei',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

export function parseTaipeiOrIsoTimestamp(raw: unknown): number {
  const s = String(raw ?? '').trim();
  if (!s) return NaN;
  if (/Z$|[+-]\d{2}:?\d{2}$/.test(s)) {
    return Date.parse(s);
  }
  const m = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (m) {
    const [, y, mo, d, h, mi, sec] = m;
    const iso = `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}T${h.padStart(2, '0')}:${mi}:${sec ?? '00'}+08:00`;
    return Date.parse(iso);
  }
  return Date.parse(s);
}

export function formatTaipeiDateTime(value: string | number | Date | null | undefined): string {
  if (value === null || value === undefined || value === '') return '';
  let ms: number;
  if (value instanceof Date) {
    ms = value.getTime();
  } else if (typeof value === 'number') {
    ms = value;
  } else {
    ms = parseTaipeiOrIsoTimestamp(value);
  }
  if (!Number.isFinite(ms) || ms <= 0) {
    return typeof value === 'string' ? value.trim() : '';
  }
  const parts = TAIPEI_DATE_TIME_FORMATTER.formatToParts(new Date(ms));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  const hour = get('hour') === '24' ? '00' : get('hour');
  return `${get('year')}/${get('month')}/${get('day')} ${hour}:${get('minute')}:${get('second')}`;
}

function normalizeEducationLevel(raw: string): EducationLevel {
  if ((EDUCATION_LEVELS as readonly string[]).includes(raw)) {
    return raw as EducationLevel;
  }
  if (raw === '碩士' || raw === '博士') return '大學以上';
  if (raw === '專科') return '大學';
  return '大學';
}

function normalizeStudyStatus(raw: string): StudyStatus {
  return (STUDY_STATUSES as readonly string[]).includes(raw)
    ? (raw as StudyStatus)
    : '正在就讀';
}

function normalizeGender(raw: string): GenderOption {
  if (raw === '男性' || raw === '生理男') return '生理男';
  if (raw === '女性' || raw === '生理女') return '生理女';
  return '生理女';
}

export function computeHighestUnlockedStage(
  bossStats: Record<string, BossRecordStats>,
  clearedStageIds?: readonly string[],
): number {
  const clearedSet = new Set<string>(clearedStageIds ?? []);
  for (const boss of BOSS_PROFILES) {
    if ((bossStats[boss.id]?.wins ?? 0) > 0) {
      clearedSet.add(boss.id);
    }
  }
  let highest = 1;
  for (const boss of BOSS_PROFILES) {
    const unlocked = !boss.unlockRequirementBossId || clearedSet.has(boss.unlockRequirementBossId);
    if (unlocked) {
      highest = Math.max(highest, boss.stageNumber);
    }
  }
  return highest;
}

export function normalizeSeparatedBossStats(
  bossStats: Record<string, BossRecordStats>,
  alreadySeparated = false,
): Record<string, BossRecordStats> {
  if (alreadySeparated) return bossStats;
  const next: Record<string, BossRecordStats> = {};
  for (const [key, stat] of Object.entries(bossStats ?? {})) {
    const ultBy = Math.max(0, Number(stat?.ultimateSpankedByBoss ?? 0) || 0);
    const rawBy = Math.max(0, Number(stat?.spankedByBoss ?? 0) || 0);
    next[key] = {
      wins: Math.max(0, Number(stat?.wins ?? 0) || 0),
      losses: Math.max(0, Number(stat?.losses ?? 0) || 0),
      spankedBoss: Math.max(0, Number(stat?.spankedBoss ?? 0) || 0),
      spankedByBoss: Math.max(0, rawBy - ultBy),
      ultimateSpankedBoss: Math.max(0, Number(stat?.ultimateSpankedBoss ?? 0) || 0),
      ultimateSpankedByBoss: ultBy,
    };
  }
  return next;
}

export function computeAggregateStats(
  bossStats: Record<string, BossRecordStats>,
): {
  totalWins: number;
  totalLosses: number;
  totalSpankedBoss: number;
  totalSpankedByBoss: number;
  totalUltimateSpankedBoss: number;
  totalUltimateSpankedByBoss: number;
} {
  let totalWins = 0;
  let totalLosses = 0;
  let totalSpankedBoss = 0;
  let totalSpankedByBoss = 0;
  let totalUltimateSpankedBoss = 0;
  let totalUltimateSpankedByBoss = 0;
  for (const [key, stat] of Object.entries(bossStats)) {
    totalWins += Number(stat?.wins ?? 0);
    totalLosses += Number(stat?.losses ?? 0);
    if (key === 'mp_pvp') {
      totalSpankedBoss += Number(stat?.spankedBoss ?? 0);
      totalUltimateSpankedBoss += Number(stat?.ultimateSpankedBoss ?? 0);
    }
    totalSpankedByBoss += Number(stat?.spankedByBoss ?? 0);
    totalUltimateSpankedByBoss += Number(stat?.ultimateSpankedByBoss ?? 0);
  }
  return {
    totalWins,
    totalLosses,
    totalSpankedBoss,
    totalSpankedByBoss,
    totalUltimateSpankedBoss,
    totalUltimateSpankedByBoss,
  };
}

function formatWinRateText(wins: number, losses: number): string {
  const total = wins + losses;
  if (total <= 0) return '0%';
  return `${Math.round((wins / total) * 100)}%`;
}

export function mergeBossStatsMaps(
  a?: Record<string, BossRecordStats> | null,
  b?: Record<string, BossRecordStats> | null,
): Record<string, BossRecordStats> {
  const result: Record<string, BossRecordStats> = {};
  const keys = new Set<string>([
    ...Object.keys(a ?? {}),
    ...Object.keys(b ?? {}),
  ]);
  for (const key of keys) {
    const sA = a?.[key];
    const sB = b?.[key];
    result[key] = {
      wins: Math.max(Math.max(0, Number(sA?.wins ?? 0) || 0), Math.max(0, Number(sB?.wins ?? 0) || 0)),
      losses: Math.max(
        Math.max(0, Number(sA?.losses ?? 0) || 0),
        Math.max(0, Number(sB?.losses ?? 0) || 0),
      ),
      spankedBoss: Math.max(
        Math.max(0, Number(sA?.spankedBoss ?? 0) || 0),
        Math.max(0, Number(sB?.spankedBoss ?? 0) || 0),
      ),
      spankedByBoss: Math.max(
        Math.max(0, Number(sA?.spankedByBoss ?? 0) || 0),
        Math.max(0, Number(sB?.spankedByBoss ?? 0) || 0),
      ),
      ultimateSpankedBoss: Math.max(
        Math.max(0, Number(sA?.ultimateSpankedBoss ?? 0) || 0),
        Math.max(0, Number(sB?.ultimateSpankedBoss ?? 0) || 0),
      ),
      ultimateSpankedByBoss: Math.max(
        Math.max(0, Number(sA?.ultimateSpankedByBoss ?? 0) || 0),
        Math.max(0, Number(sB?.ultimateSpankedByBoss ?? 0) || 0),
      ),
    };
  }
  return result;
}

export function mergeMatchHistories(
  a?: SheetMatchRecord[] | null,
  b?: SheetMatchRecord[] | null,
  maxItems = 40,
): SheetMatchRecord[] {
  const map = new Map<string, SheetMatchRecord>();
  const combined = [...(a ?? []), ...(b ?? [])];
  for (const item of combined) {
    if (!item || !item.id) continue;
    const prev = map.get(item.id);
    if (!prev) {
      map.set(item.id, item);
      continue;
    }
    const prevLen = (prev.tauntComment?.length ?? 0) + (prev.failedQuestions?.length ?? 0);
    const curLen = (item.tauntComment?.length ?? 0) + (item.failedQuestions?.length ?? 0);
    if (curLen >= prevLen) {
      map.set(item.id, item);
    }
  }
  const list = Array.from(map.values());
  const parseOrder = (r: SheetMatchRecord): number => {
    const m = r.id.match(/(\d{10,})/);
    if (m) return Number(m[1]);
    const t = Date.parse((r.recordedAt || '').replace(/\//g, '-'));
    return Number.isFinite(t) ? t : 0;
  };
  list.sort((x, y) => parseOrder(y) - parseOrder(x));
  return list.slice(0, maxItems);
}

export function emptyAggregateStatsTotals(): AggregateStatsTotals {
  return {
    totalWins: 0,
    totalLosses: 0,
    totalSpankedBoss: 0,
    totalSpankedByBoss: 0,
    totalUltimateSpankedBoss: 0,
    totalUltimateSpankedByBoss: 0,
  };
}

export function computeStatsBaselineOffset(
  account: PlayerAccountRecord | null,
  localBossStats: Record<string, BossRecordStats>,
): AggregateStatsTotals {
  if (!account) return emptyAggregateStatsTotals();
  const agg = computeAggregateStats(localBossStats);
  let legacySoloSpankedBoss = 0;
  let legacySoloUltSpankedBoss = 0;
  for (const [key, stat] of Object.entries(localBossStats ?? {})) {
    if (key !== 'mp_pvp') {
      legacySoloSpankedBoss += Math.max(0, Number(stat?.spankedBoss ?? 0) || 0);
      legacySoloUltSpankedBoss += Math.max(0, Number(stat?.ultimateSpankedBoss ?? 0) || 0);
    }
  }
  const explicit = account.statsBaselineOffset;
  return {
    totalWins: Math.max(
      Math.max(0, Number(explicit?.totalWins ?? 0) || 0),
      Math.max(0, (Number(account.totalWins ?? 0) || 0) - agg.totalWins),
    ),
    totalLosses: Math.max(
      Math.max(0, Number(explicit?.totalLosses ?? 0) || 0),
      Math.max(0, (Number(account.totalLosses ?? 0) || 0) - agg.totalLosses),
    ),
    totalSpankedBoss: Math.max(
      Math.max(0, Number(explicit?.totalSpankedBoss ?? 0) || 0),
      Math.max(
        0,
        (Number(account.totalSpankedBoss ?? 0) || 0) -
          legacySoloSpankedBoss -
          agg.totalSpankedBoss,
      ),
    ),
    totalSpankedByBoss: Math.max(
      Math.max(0, Number(explicit?.totalSpankedByBoss ?? 0) || 0),
      Math.max(0, (Number(account.totalSpankedByBoss ?? 0) || 0) - agg.totalSpankedByBoss),
    ),
    totalUltimateSpankedBoss: Math.max(
      Math.max(0, Number(explicit?.totalUltimateSpankedBoss ?? 0) || 0),
      Math.max(
        0,
        (Number(account.totalUltimateSpankedBoss ?? 0) || 0) -
          legacySoloUltSpankedBoss -
          agg.totalUltimateSpankedBoss,
      ),
    ),
    totalUltimateSpankedByBoss: Math.max(
      Math.max(0, Number(explicit?.totalUltimateSpankedByBoss ?? 0) || 0),
      Math.max(
        0,
        (Number(account.totalUltimateSpankedByBoss ?? 0) || 0) - agg.totalUltimateSpankedByBoss,
      ),
    ),
  };
}

function serializeRecordToCleanRow(record: PlayerAccountRecord): (string | number)[] {
  const detailAgg = computeAggregateStats(record.bossStats ?? {});
  const offset = record.statsBaselineOffset;
  const agg: AggregateStatsTotals = {
    totalWins: Math.max(
      detailAgg.totalWins + Math.max(0, Number(offset?.totalWins ?? 0) || 0),
      Math.max(0, Number(record.totalWins ?? 0) || 0),
    ),
    totalLosses: Math.max(
      detailAgg.totalLosses + Math.max(0, Number(offset?.totalLosses ?? 0) || 0),
      Math.max(0, Number(record.totalLosses ?? 0) || 0),
    ),
    totalSpankedBoss: Math.max(
      detailAgg.totalSpankedBoss + Math.max(0, Number(offset?.totalSpankedBoss ?? 0) || 0),
      Math.max(0, Number(record.totalSpankedBoss ?? 0) || 0),
    ),
    totalSpankedByBoss: Math.max(
      detailAgg.totalSpankedByBoss + Math.max(0, Number(offset?.totalSpankedByBoss ?? 0) || 0),
      Math.max(0, Number(record.totalSpankedByBoss ?? 0) || 0),
    ),
    totalUltimateSpankedBoss: Math.max(
      detailAgg.totalUltimateSpankedBoss +
        Math.max(0, Number(offset?.totalUltimateSpankedBoss ?? 0) || 0),
      Math.max(0, Number(record.totalUltimateSpankedBoss ?? 0) || 0),
    ),
    totalUltimateSpankedByBoss: Math.max(
      detailAgg.totalUltimateSpankedByBoss +
        Math.max(0, Number(offset?.totalUltimateSpankedByBoss ?? 0) || 0),
      Math.max(0, Number(record.totalUltimateSpankedByBoss ?? 0) || 0),
    ),
  };
  const highestStage = Math.max(
    Math.max(1, record.highestUnlockedStage || 1),
    computeHighestUnlockedStage(record.bossStats, record.clearedStageIds),
  );
  const roleName = getProtagonistById(record.selectedProtagonistId).name;

  return [
    sanitizeSheetCellText(record.username),
    sanitizeSheetCellText(record.nickname),
    record.educationLevel,
    record.studyStatus,
    record.gender,
    roleName,
    Math.max(0, Math.round(record.allDefeatedCount ?? 0)),
    agg.totalWins,
    agg.totalLosses,
    formatWinRateText(agg.totalWins, agg.totalLosses),
    agg.totalSpankedBoss,
    agg.totalSpankedByBoss,
    agg.totalUltimateSpankedBoss,
    agg.totalUltimateSpankedByBoss,
    highestStage,
    formatTaipeiDateTime(record.createdAt),
    formatTaipeiDateTime(record.updatedAt),
    sanitizeSheetCellText(record.passwordHash),
    sanitizeSheetCellText((record.instagram ?? '').trim()),
  ];
}

function normalizeSheetLookupKey(raw: unknown): string {
  return String(raw ?? '').replace(/^'+/, '').trim().toLowerCase();
}

export function getPlayerSheetRowSignature(record: PlayerAccountRecord): string {
  const row = serializeRecordToCleanRow(record);
  // Ignore updatedAt timestamp (index 16) so reloads/logins with identical stats never trigger re-writes
  row[16] = '';
  return JSON.stringify(row);
}

function unescapeSheetText(raw: unknown): string {
  return String(raw ?? '').replace(/^'(?=[=+\-@\t\r])/, '').trim();
}

function parseCleanRowToRecord(row: unknown[], rowIndex: number): PlayerAccountRecord | null {
  const username = unescapeSheetText(row[0]);
  if (!username) return null;

  const nickname = String(row[1] ?? username).trim() || username;
  const educationLevel = normalizeEducationLevel(String(row[2] ?? ''));
  const studyStatus = normalizeStudyStatus(String(row[3] ?? ''));
  const gender = normalizeGender(String(row[4] ?? ''));
  const roleLabel = String(row[5] ?? '').trim();
  const parsedDefeated = Number(row[6]);
  const allDefeatedCount = Number.isFinite(parsedDefeated) ? Math.max(0, Math.round(parsedDefeated)) : 0;
  const totalWins = Math.max(0, Number(row[7] ?? 0) || 0);
  const totalLosses = Math.max(0, Number(row[8] ?? 0) || 0);
  const totalSpankedBoss = Math.max(0, Number(row[10] ?? 0) || 0);
  const totalSpankedByBoss = Math.max(0, Number(row[11] ?? 0) || 0);

  const isNew17Col =
    row.length >= 16 ||
    (row[14] !== undefined && row[14] !== '' && Number.isFinite(Number(row[14])));

  const totalUltimateSpankedBoss = isNew17Col ? Math.max(0, Number(row[12] ?? 0) || 0) : 0;
  const totalUltimateSpankedByBoss = isNew17Col ? Math.max(0, Number(row[13] ?? 0) || 0) : 0;
  const highestUnlockedStage = isNew17Col
    ? Math.max(1, Number(row[14] ?? 1) || 1)
    : Math.max(1, Number(row[12] ?? 1) || 1);

  const passwordHash = String(row[17] ?? '').trim();
  const instagram = isNew17Col ? unescapeSheetText(row[18]) : '';

  return {
    username,
    passwordHash,
    nickname,
    instagram,
    educationLevel,
    studyStatus,
    gender,
    selectedProtagonistId: roleLabel || 'protag_1',
    cash: 0,
    allDefeatedCount,
    totalWins,
    totalLosses,
    totalSpankedBoss,
    totalSpankedByBoss,
    totalUltimateSpankedBoss,
    totalUltimateSpankedByBoss,
    highestUnlockedStage,
    bossCashMap: {},
    bossStats: {},
    history: [],
    createdAt: String(isNew17Col ? (row[15] ?? '') : (row[13] ?? '')),
    updatedAt: String(isNew17Col ? (row[16] ?? '') : (row[14] ?? '')),
    rowIndex,
  };
}

function buildRange(sheetName: string, cellRange: string): string {
  const escapedName = sheetName.replace(/'/g, "''");
  return `'${escapedName}'!${cellRange}`;
}

interface SpreadsheetMetadataResponse {
  properties?: { title?: string };
  sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
}

export async function getSpreadsheetMetadata(
  token: string,
  spreadsheetId: string,
): Promise<SheetConnectionInfo> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}?fields=properties.title,sheets.properties`;

  const meta = await sheetsFetch<SpreadsheetMetadataResponse>(url, token);
  const title = meta.properties?.title?.trim() || '數學挑戰王玩家統計表';
  const tabs = (meta.sheets ?? [])
    .map((s) => s.properties?.title?.trim())
    .filter((t): t is string => Boolean(t));

  if (tabs.length === 0) {
    throw new Error('該試算表內沒有可用的工作表分頁。');
  }

  const chosenTab = tabs.includes(DEFAULT_SHEET_TAB_NAME) ? DEFAULT_SHEET_TAB_NAME : tabs[0];

  return {
    spreadsheetId,
    title,
    sheetName: chosenTab,
    spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit`,
  };
}

export function formatPunishmentStatus(
  result: 'WIN' | 'LOSS' | 'TIE',
  bankruptPunished: boolean,
  isUltimatePunishment?: boolean,
): PunishmentStatus {
  if (!bankruptPunished || result === 'TIE') return '無懲罰';
  return isUltimatePunishment ? '終極懲罰' : '普通懲罰';
}

export function formatSpankRelation(
  result: 'WIN' | 'LOSS' | 'TIE',
  bankruptPunished: boolean,
  opponentName: string,
  isUltimatePunishment?: boolean,
  protagonistName?: string,
  playerName?: string,
): string {
  const status = formatPunishmentStatus(result, bankruptPunished, isUltimatePunishment);
  if (status === '無懲罰') return '無懲罰';
  const cleanOpp = opponentName.trim() || '對手';
  const cleanPlayer = playerName?.trim() || '';
  const subject = cleanPlayer
    ? protagonistName
      ? `「${cleanPlayer}」（${protagonistName}）`
      : `「${cleanPlayer}」`
    : protagonistName
      ? `[${protagonistName}]`
      : '玩家';
  return result === 'LOSS'
    ? `${subject} 被「${cleanOpp}」打屁股`
    : `${subject} 打「${cleanOpp}」屁股`;
}

function formatResultLabel(result: 'WIN' | 'LOSS' | 'TIE'): string {
  if (result === 'WIN') return '勝';
  if (result === 'LOSS') return '敗';
  return '平手';
}

function parseResultLabel(raw: string): 'WIN' | 'LOSS' | 'TIE' {
  const val = raw.trim();
  if (val === '勝' || val === 'WIN') return 'WIN';
  if (val === '敗' || val === 'LOSS') return 'LOSS';
  return 'TIE';
}

export function serializeMatchLogToRow(
  account: Pick<
    PlayerAccountRecord,
    'username' | 'nickname' | 'educationLevel' | 'studyStatus' | 'gender' | 'selectedProtagonistId'
  >,
  match: SheetMatchRecord,
): (string | number)[] {
  const protagonistName = getProtagonistById(account.selectedProtagonistId)?.name;
  const playerDisplayName = account.nickname?.trim() || account.username;
  const punishmentStatus = formatPunishmentStatus(
    match.result,
    match.bankruptPunished,
    match.isUltimatePunishment,
  );
  const spankDetail = formatSpankRelation(
    match.result,
    match.bankruptPunished,
    match.opponentName,
    match.isUltimatePunishment,
    protagonistName,
    playerDisplayName,
  );
  return [
    sanitizeSheetCellText(match.id),
    sanitizeSheetCellText(formatTaipeiDateTime(match.recordedAt || match.timestamp)),
    sanitizeSheetCellText(account.username),
    sanitizeSheetCellText(account.nickname),
    account.educationLevel,
    account.studyStatus,
    account.gender,
    sanitizeSheetCellText(protagonistName || '星野遙'),
    match.mode,
    sanitizeSheetCellText(match.opponentName),
    formatResultLabel(match.result),
    punishmentStatus,
    sanitizeSheetCellText(spankDetail),
    Math.max(0, Math.round(match.cashAfter)),
    sanitizeSheetCellText(match.tauntComment),
    sanitizeSheetCellText(match.failedQuestions || ''),
  ];
}

function parseMatchLogRow(row: unknown[], rowIndex: number): SheetMatchLogEntry | null {
  const matchId = String(row[0] ?? '').trim();
  const username = String(row[2] ?? '').trim();
  if (!matchId || !username) return null;

  const col7 = String(row[7] ?? '').trim();
  const col8 = String(row[8] ?? '').trim();
  const isModeToken = (v: string) =>
    v === '真人連線' || v === '國小數學關卡' || v === '關主挑戰';
  const offset = isModeToken(col8) || (!isModeToken(col7) && row.length >= 15) ? 1 : 0;

  const result = parseResultLabel(String(row[9 + offset] ?? ''));
  const rawStatus = String(row[10 + offset] ?? '').trim();
  let bankruptPunished = false;
  let isUltimatePunishment = false;
  let punishmentStatus: PunishmentStatus = '無懲罰';

  if (rawStatus === '終極懲罰') {
    bankruptPunished = true;
    isUltimatePunishment = true;
    punishmentStatus = '終極懲罰';
  } else if (rawStatus === '普通懲罰' || rawStatus === '是') {
    bankruptPunished = true;
    isUltimatePunishment = false;
    punishmentStatus = '普通懲罰';
  } else {
    const legacyCol = String(row[11 + offset] ?? '').trim();
    if (legacyCol === '是') {
      bankruptPunished = true;
      isUltimatePunishment = true;
      punishmentStatus = '終極懲罰';
    } else if (rawStatus === '是' || rawStatus === '是(破產)') {
      bankruptPunished = true;
      punishmentStatus = '普通懲罰';
    }
  }

  const nickname = String(row[3] ?? username).trim() || username;
  const protagonistName = offset === 1 ? String(row[7] ?? '').trim() || undefined : undefined;
  const opponentName = String(row[8 + offset] ?? '').trim() || '對手';
  const formattedSpank = formatSpankRelation(
    result,
    bankruptPunished,
    opponentName,
    isUltimatePunishment,
    protagonistName,
    nickname,
  );
  const rawSpank = String(row[11 + offset] ?? '').trim();
  const spankDetail =
    punishmentStatus === '無懲罰'
      ? '無懲罰'
      : !rawSpank || (!rawSpank.includes(nickname) && !rawSpank.includes(username))
        ? formattedSpank
        : rawSpank;
  const parsedCash = Number(row[12 + offset]);

  const rawMode = String(row[7 + offset] ?? '').trim();
  const mode: SheetMatchLogEntry['mode'] =
    rawMode === '真人連線' ? '真人連線' : rawMode === '國小數學關卡' ? '國小數學關卡' : '關主挑戰';

  return {
    matchId,
    recordedAt: String(row[1] ?? '').trim(),
    username,
    nickname,
    educationLevel: normalizeEducationLevel(String(row[4] ?? '')),
    studyStatus: normalizeStudyStatus(String(row[5] ?? '')),
    gender: normalizeGender(String(row[6] ?? '')),
    mode,
    opponentName,
    result,
    bankruptPunished,
    isUltimatePunishment,
    punishmentStatus,
    spankDetail,
    cashAfter: Number.isFinite(parsedCash) ? Math.max(0, Math.round(parsedCash)) : 0,
    tauntComment: String(row[13 + offset] ?? '').trim(),
    failedQuestions: String(row[14 + offset] ?? '').trim(),
    rowIndex,
  };
}

export async function createStatsSpreadsheet(
  token: string,
  title: string,
): Promise<SheetConnectionInfo> {
  const created = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
  }>('https://sheets.googleapis.com/v4/spreadsheets', token, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title: title.trim() || '數學挑戰王－玩家統計比較表',
      },
      sheets: [
        {
          properties: {
            title: DEFAULT_SHEET_TAB_NAME,
          },
        },
        {
          properties: {
            title: DEFAULT_MATCH_LOG_TAB_NAME,
          },
        },
        {
          properties: {
            title: DEFAULT_LINEUP_LOG_TAB_NAME,
          },
        },
      ],
    }),
  });

  const spreadsheetId = created.spreadsheetId;
  await writeSheetHeaders(token, spreadsheetId, DEFAULT_SHEET_TAB_NAME);
  await writeMatchLogHeaders(token, spreadsheetId, DEFAULT_MATCH_LOG_TAB_NAME);
  await writeLineupLogHeaders(token, spreadsheetId, DEFAULT_LINEUP_LOG_TAB_NAME);

  return {
    spreadsheetId,
    title: created.properties?.title || title,
    sheetName: DEFAULT_SHEET_TAB_NAME,
    spreadsheetUrl:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit`,
  };
}

export async function writeSheetHeaders(
  token: string,
  spreadsheetId: string,
  sheetName: string,
): Promise<void> {
  const range = encodeURIComponent(buildRange(sheetName, 'A1:S1'));
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}/values/${range}?valueInputOption=RAW`;

  await sheetsFetch(url, token, {
    method: 'PUT',
    body: JSON.stringify({
      values: [[...SHEET_HEADERS]],
    }),
  });
}

export async function checkHeadersNeedInit(
  token: string,
  spreadsheetId: string,
  sheetName: string,
): Promise<boolean> {
  const range = encodeURIComponent(buildRange(sheetName, 'A1:S1'));
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}/values/${range}`;
  const resp = await sheetsFetch<{ values?: unknown[][] }>(url, token);
  const firstRow = resp.values?.[0] ?? [];
  return (
    String(firstRow[0] ?? '').trim() !== SHEET_HEADERS[0] ||
    String(firstRow[1] ?? '').trim() !== SHEET_HEADERS[1] ||
    String(firstRow[12] ?? '').trim() !== SHEET_HEADERS[12] ||
    String(firstRow[13] ?? '').trim() !== SHEET_HEADERS[13] ||
    String(firstRow[18] ?? '').trim() !== SHEET_HEADERS[18]
  );
}

export async function fetchAllSheetPlayers(
  token: string,
  spreadsheetId: string,
  sheetName: string,
): Promise<PlayerAccountRecord[]> {
  const range = encodeURIComponent(buildRange(sheetName, 'A2:S5000'));
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}/values/${range}`;

  const resp = await sheetsFetch<{ values?: unknown[][] }>(url, token);
  const rows = resp.values ?? [];
  const records: PlayerAccountRecord[] = [];
  for (let i = 0; i < rows.length; i++) {
    const parsed = parseCleanRowToRecord(rows[i], i + 2);
    if (parsed) records.push(parsed);
  }
  return records;
}

export async function upsertPlayersToSheet(
  token: string,
  spreadsheetId: string,
  sheetName: string,
  playersToSync: PlayerAccountRecord[],
): Promise<PlayerAccountRecord[]> {
  const needHeaders = await checkHeadersNeedInit(token, spreadsheetId, sheetName);
  if (needHeaders) {
    await writeSheetHeaders(token, spreadsheetId, sheetName);
  }

  const existingRows = await fetchAllSheetPlayers(token, spreadsheetId, sheetName);
  const rowsByKey = new Map<string, PlayerAccountRecord[]>();
  for (const row of existingRows) {
    const key = normalizeSheetLookupKey(row.username);
    if (!key) continue;
    const list = rowsByKey.get(key) ?? [];
    list.push(row);
    rowsByKey.set(key, list);
  }

  // Deduplicate incoming batch by normalized username (keep latest entry)
  const dedupedPlayersMap = new Map<string, PlayerAccountRecord>();
  for (const player of playersToSync) {
    const key = normalizeSheetLookupKey(player.username);
    if (!key) continue;
    dedupedPlayersMap.set(key, player);
  }

  const rowsToAppend: (string | number)[][] = [];
  const duplicateRowIndicesToDelete: number[] = [];

  for (const [key, player] of dedupedPlayersMap.entries()) {
    const matches = rowsByKey.get(key) ?? [];
    const primaryMatch = matches[0];
    if (primaryMatch?.rowIndex) {
      const rowRange = encodeURIComponent(
        buildRange(sheetName, `A${primaryMatch.rowIndex}:S${primaryMatch.rowIndex}`),
      );
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId,
      )}/values/${rowRange}?valueInputOption=RAW`;
      await sheetsFetch(url, token, {
        method: 'PUT',
        body: JSON.stringify({
          values: [serializeRecordToCleanRow(player)],
        }),
      });
      for (let i = 1; i < matches.length; i++) {
        const dupIdx = matches[i].rowIndex;
        if (dupIdx) duplicateRowIndicesToDelete.push(dupIdx);
      }
    } else {
      rowsToAppend.push(serializeRecordToCleanRow(player));
    }
  }

  if (duplicateRowIndicesToDelete.length > 0) {
    const metaUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId,
    )}?fields=sheets.properties`;
    const meta = await sheetsFetch<SpreadsheetMetadataResponse>(metaUrl, token);
    const targetSheet = (meta.sheets ?? []).find(
      (s) => s.properties?.title?.trim().toLowerCase() === sheetName.trim().toLowerCase(),
    );
    const sheetId = targetSheet?.properties?.sheetId ?? 0;
    const sortedDesc = Array.from(new Set(duplicateRowIndicesToDelete)).sort((a, b) => b - a);
    const batchUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId,
    )}:batchUpdate`;
    await sheetsFetch(batchUrl, token, {
      method: 'POST',
      body: JSON.stringify({
        requests: sortedDesc.map((rowIdx) => ({
          deleteDimension: {
            range: {
              sheetId,
              dimension: 'ROWS',
              startIndex: rowIdx - 1,
              endIndex: rowIdx,
            },
          },
        })),
      }),
    });
  }

  if (rowsToAppend.length > 0) {
    const range = encodeURIComponent(buildRange(sheetName, 'A1:S1'));
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId,
    )}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`;
    await sheetsFetch(url, token, {
      method: 'POST',
      body: JSON.stringify({
        values: rowsToAppend,
      }),
    });
  }

  return fetchAllSheetPlayers(token, spreadsheetId, sheetName);
}

export async function deleteSheetPlayer(
  token: string,
  spreadsheetId: string,
  sheetName: string,
  username: string,
): Promise<void> {
  const metaUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}?fields=sheets.properties`;
  const meta = await sheetsFetch<SpreadsheetMetadataResponse>(metaUrl, token);
  const targetSheet = (meta.sheets ?? []).find(
    (s) => s.properties?.title?.trim().toLowerCase() === sheetName.trim().toLowerCase(),
  );
  const sheetId = targetSheet?.properties?.sheetId ?? 0;

  const players = await fetchAllSheetPlayers(token, spreadsheetId, sheetName);
  const target = players.find((p) => p.username.toLowerCase() === username.toLowerCase());
  if (!target || !target.rowIndex) return;

  const batchUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}:batchUpdate`;
  await sheetsFetch(batchUrl, token, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId,
              dimension: 'ROWS',
              startIndex: target.rowIndex - 1,
              endIndex: target.rowIndex,
            },
          },
        },
      ],
    }),
  });
}

async function ensureMatchLogTabExists(
  token: string,
  spreadsheetId: string,
  tabName = DEFAULT_MATCH_LOG_TAB_NAME,
): Promise<void> {
  const metaUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}?fields=sheets.properties.title`;
  const meta = await sheetsFetch<SpreadsheetMetadataResponse>(metaUrl, token);
  const exists = (meta.sheets ?? []).some((s) => s.properties?.title?.trim() === tabName);
  if (!exists) {
    const batchUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId,
    )}:batchUpdate`;
    await sheetsFetch(batchUrl, token, {
      method: 'POST',
      body: JSON.stringify({
        requests: [{ addSheet: { properties: { title: tabName } } }],
      }),
    });
  }
}

export async function writeMatchLogHeaders(
  token: string,
  spreadsheetId: string,
  tabName = DEFAULT_MATCH_LOG_TAB_NAME,
): Promise<void> {
  const range = encodeURIComponent(buildRange(tabName, 'A1:P1'));
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}/values/${range}?valueInputOption=RAW`;

  await sheetsFetch(url, token, {
    method: 'PUT',
    body: JSON.stringify({
      values: [[...MATCH_LOG_HEADERS]],
    }),
  });
}

async function checkMatchLogHeadersNeedInit(
  token: string,
  spreadsheetId: string,
  tabName = DEFAULT_MATCH_LOG_TAB_NAME,
): Promise<boolean> {
  const range = encodeURIComponent(buildRange(tabName, 'A1:P1'));
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}/values/${range}`;
  const resp = await sheetsFetch<{ values?: unknown[][] }>(url, token);
  const firstRow = resp.values?.[0] ?? [];
  return (
    String(firstRow[0] ?? '').trim() !== MATCH_LOG_HEADERS[0] ||
    String(firstRow[7] ?? '').trim() !== MATCH_LOG_HEADERS[7] ||
    String(firstRow[11] ?? '').trim() !== MATCH_LOG_HEADERS[11] ||
    String(firstRow[14] ?? '').trim() !== MATCH_LOG_HEADERS[14] ||
    String(firstRow[15] ?? '').trim() !== MATCH_LOG_HEADERS[15]
  );
}

export async function fetchAllSheetMatchLogs(
  token: string,
  spreadsheetId: string,
  tabName = DEFAULT_MATCH_LOG_TAB_NAME,
): Promise<SheetMatchLogEntry[]> {
  const metaUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}?fields=sheets.properties.title`;
  const meta = await sheetsFetch<SpreadsheetMetadataResponse>(metaUrl, token);
  const exists = (meta.sheets ?? []).some((s) => s.properties?.title?.trim() === tabName);
  if (!exists) return [];

  const range = encodeURIComponent(buildRange(tabName, 'A2:P5000'));
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}/values/${range}`;
  const resp = await sheetsFetch<{ values?: unknown[][] }>(url, token);
  const rows = resp.values ?? [];
  const entries: SheetMatchLogEntry[] = [];
  for (let i = 0; i < rows.length; i++) {
    const parsed = parseMatchLogRow(rows[i], i + 2);
    if (parsed) entries.push(parsed);
  }
  return entries;
}

export async function upsertMatchLogsToSheet(
  token: string,
  spreadsheetId: string,
  players: PlayerAccountRecord[],
  tabName = DEFAULT_MATCH_LOG_TAB_NAME,
): Promise<SheetMatchLogEntry[]> {
  await ensureMatchLogTabExists(token, spreadsheetId, tabName);
  const needHeaders = await checkMatchLogHeadersNeedInit(token, spreadsheetId, tabName);
  if (needHeaders) {
    await writeMatchLogHeaders(token, spreadsheetId, tabName);
  }

  const existing = await fetchAllSheetMatchLogs(token, spreadsheetId, tabName);
  const byKey = new Map<string, SheetMatchLogEntry>();
  for (const entry of existing) {
    byKey.set(`${entry.matchId}::${entry.username.toLowerCase()}`, entry);
  }

  const rowsToAppend: (string | number)[][] = [];
  const seenKeys = new Set<string>();

  for (const player of players) {
    for (const match of player.history ?? []) {
      const key = `${match.id}::${player.username.toLowerCase()}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);

      const serialized = serializeMatchLogToRow(player, match);
      const existingEntry = byKey.get(key);
      if (existingEntry?.rowIndex) {
        const expectedSpank = formatSpankRelation(
          match.result,
          match.bankruptPunished,
          match.opponentName,
          match.isUltimatePunishment,
          getProtagonistById(player.selectedProtagonistId)?.name,
          player.nickname?.trim() || player.username,
        );
        const expectedFailed = (match.failedQuestions ?? '').trim();
        const unchanged =
          existingEntry.tauntComment === match.tauntComment &&
          existingEntry.cashAfter === Math.max(0, Math.round(match.cashAfter)) &&
          existingEntry.isUltimatePunishment === Boolean(match.isUltimatePunishment) &&
          existingEntry.spankDetail === expectedSpank &&
          existingEntry.failedQuestions === expectedFailed;
        if (!unchanged) {
          const rowRange = encodeURIComponent(
            buildRange(tabName, `A${existingEntry.rowIndex}:P${existingEntry.rowIndex}`),
          );
          const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
            spreadsheetId,
          )}/values/${rowRange}?valueInputOption=RAW`;
          await sheetsFetch(url, token, {
            method: 'PUT',
            body: JSON.stringify({ values: [serialized] }),
          });
        }
      } else {
        rowsToAppend.push(serialized);
      }
    }
  }

  if (rowsToAppend.length > 0) {
    const range = encodeURIComponent(buildRange(tabName, 'A1:P1'));
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId,
    )}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`;
    await sheetsFetch(url, token, {
      method: 'POST',
      body: JSON.stringify({ values: rowsToAppend }),
    });
  }

  return fetchAllSheetMatchLogs(token, spreadsheetId, tabName);
}

export function mergeMatchLogs(
  sheetLogs: SheetMatchLogEntry[],
  localPlayers: PlayerAccountRecord[],
): SheetMatchLogEntry[] {
  const map = new Map<string, SheetMatchLogEntry>();
  for (const item of sheetLogs) {
    map.set(`${item.matchId}::${item.username.toLowerCase()}`, item);
  }
  for (const player of localPlayers) {
    const protagonistName = getProtagonistById(player.selectedProtagonistId)?.name;
    const playerDisplayName = player.nickname?.trim() || player.username;
    for (const match of player.history ?? []) {
      const key = `${match.id}::${player.username.toLowerCase()}`;
      const existing = map.get(key);
      const punishmentStatus = formatPunishmentStatus(
        match.result,
        match.bankruptPunished,
        match.isUltimatePunishment,
      );
      const localEntry: SheetMatchLogEntry = {
        matchId: match.id,
        recordedAt: match.recordedAt || match.timestamp,
        username: player.username,
        nickname: player.nickname,
        educationLevel: player.educationLevel,
        studyStatus: player.studyStatus,
        gender: player.gender,
        mode: match.mode,
        opponentName: match.opponentName,
        result: match.result,
        bankruptPunished: match.bankruptPunished,
        isUltimatePunishment: Boolean(match.isUltimatePunishment),
        punishmentStatus,
        spankDetail: formatSpankRelation(
          match.result,
          match.bankruptPunished,
          match.opponentName,
          match.isUltimatePunishment,
          protagonistName,
          playerDisplayName,
        ),
        cashAfter: Math.max(0, Math.round(match.cashAfter)),
        tauntComment: match.tauntComment,
        failedQuestions: (match.failedQuestions ?? '').trim(),
        rowIndex: existing?.rowIndex,
      };
      if (
        !existing ||
        (localEntry.tauntComment && localEntry.tauntComment !== existing.tauntComment) ||
        (localEntry.failedQuestions && localEntry.failedQuestions !== existing.failedQuestions) ||
        localEntry.spankDetail !== existing.spankDetail
      ) {
        map.set(key, localEntry);
      }
    }
  }
  const extractOrderTs = (entry: SheetMatchLogEntry): number => {
    const idDigits = entry.matchId.match(/_(\d{10,})/);
    if (idDigits?.[1]) return Number(idDigits[1]);
    const parsed = Date.parse(entry.recordedAt);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  return Array.from(map.values()).sort((a, b) => extractOrderTs(b) - extractOrderTs(a));
}

export function serializeLineupLogToRow(entry: SheetLineupLogEntry): (string | number)[] {
  const fromRoleName = getProtagonistById(entry.fromProtagonistId)?.name || '主角';
  const targetRoleName = getProtagonistById(entry.targetProtagonistId)?.name || '主角';
  return [
    sanitizeSheetCellText(entry.id),
    sanitizeSheetCellText(
      formatTaipeiDateTime(entry.recordedAt || entry.createdAtMs || Date.now()),
    ),
    sanitizeSheetCellText(entry.roomCode),
    sanitizeSheetCellText(entry.fromAccountKey),
    sanitizeSheetCellText(entry.fromName),
    sanitizeSheetCellText(fromRoleName),
    sanitizeSheetCellText(entry.targetAccountKey),
    sanitizeSheetCellText(entry.targetName),
    sanitizeSheetCellText(targetRoleName),
    sanitizeSheetCellText(entry.message),
  ];
}

function parseLineupLogRow(row: unknown[], rowIndex: number): SheetLineupLogEntry | null {
  const id = String(row[0] ?? '').trim();
  if (!id) return null;
  const recordedAt = String(row[1] ?? '').trim();
  const parsedTs = parseTaipeiOrIsoTimestamp(recordedAt);
  return {
    id,
    recordedAt,
    roomCode: String(row[2] ?? '').trim(),
    fromAccountKey: String(row[3] ?? '').trim(),
    fromName: String(row[4] ?? '').trim() || '對手玩家',
    fromProtagonistId: String(row[5] ?? '').trim() || 'protag_1',
    targetAccountKey: String(row[6] ?? '').trim(),
    targetName: String(row[7] ?? '').trim() || '對手玩家',
    targetProtagonistId: String(row[8] ?? '').trim() || 'protag_1',
    message: String(row[9] ?? '').trim(),
    createdAtMs: Number.isFinite(parsedTs) ? parsedTs : 0,
    rowIndex,
  };
}

export async function writeLineupLogHeaders(
  token: string,
  spreadsheetId: string,
  tabName = DEFAULT_LINEUP_LOG_TAB_NAME,
): Promise<void> {
  const range = encodeURIComponent(buildRange(tabName, 'A1:J1'));
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}/values/${range}?valueInputOption=RAW`;
  await sheetsFetch(url, token, {
    method: 'PUT',
    body: JSON.stringify({
      values: [[...LINEUP_LOG_HEADERS]],
    }),
  });
}

async function checkLineupLogHeadersNeedInit(
  token: string,
  spreadsheetId: string,
  tabName = DEFAULT_LINEUP_LOG_TAB_NAME,
): Promise<boolean> {
  const range = encodeURIComponent(buildRange(tabName, 'A1:J1'));
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}/values/${range}`;
  const resp = await sheetsFetch<{ values?: unknown[][] }>(url, token);
  const firstRow = resp.values?.[0] ?? [];
  return (
    String(firstRow[0] ?? '').trim() !== LINEUP_LOG_HEADERS[0] ||
    String(firstRow[6] ?? '').trim() !== LINEUP_LOG_HEADERS[6] ||
    String(firstRow[9] ?? '').trim() !== LINEUP_LOG_HEADERS[9]
  );
}

export async function fetchAllSheetLineupLogs(
  token: string,
  spreadsheetId: string,
  tabName = DEFAULT_LINEUP_LOG_TAB_NAME,
): Promise<SheetLineupLogEntry[]> {
  const metaUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}?fields=sheets.properties.title`;
  const meta = await sheetsFetch<SpreadsheetMetadataResponse>(metaUrl, token);
  const exists = (meta.sheets ?? []).some((s) => s.properties?.title?.trim() === tabName);
  if (!exists) return [];

  const range = encodeURIComponent(buildRange(tabName, 'A2:J5000'));
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}/values/${range}`;
  const resp = await sheetsFetch<{ values?: unknown[][] }>(url, token);
  const rows = resp.values ?? [];
  const entries: SheetLineupLogEntry[] = [];
  for (let i = 0; i < rows.length; i++) {
    const parsed = parseLineupLogRow(rows[i], i + 2);
    if (parsed) entries.push(parsed);
  }
  return entries;
}

export async function upsertLineupLogsToSheet(
  token: string,
  spreadsheetId: string,
  entries: SheetLineupLogEntry[],
  tabName = DEFAULT_LINEUP_LOG_TAB_NAME,
): Promise<SheetLineupLogEntry[]> {
  await ensureMatchLogTabExists(token, spreadsheetId, tabName);
  const needHeaders = await checkLineupLogHeadersNeedInit(token, spreadsheetId, tabName);
  if (needHeaders) {
    await writeLineupLogHeaders(token, spreadsheetId, tabName);
  }

  const existing = await fetchAllSheetLineupLogs(token, spreadsheetId, tabName);
  const byId = new Map<string, SheetLineupLogEntry>();
  for (const row of existing) {
    byId.set(row.id, row);
  }

  const rowsToAppend: (string | number)[][] = [];
  const seenIds = new Set<string>();
  for (const entry of entries) {
    if (!entry.id || seenIds.has(entry.id)) continue;
    seenIds.add(entry.id);
    const existingRow = byId.get(entry.id);
    if (existingRow?.rowIndex) {
      if (existingRow.message !== entry.message || (existingRow.targetName === '對手玩家' && entry.targetName !== '對手玩家')) {
        const rowRange = encodeURIComponent(
          buildRange(tabName, `A${existingRow.rowIndex}:J${existingRow.rowIndex}`),
        );
        const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId,
        )}/values/${rowRange}?valueInputOption=RAW`;
        await sheetsFetch(url, token, {
          method: 'PUT',
          body: JSON.stringify({ values: [serializeLineupLogToRow(entry)] }),
        });
      }
    } else {
      rowsToAppend.push(serializeLineupLogToRow(entry));
    }
  }

  if (rowsToAppend.length > 0) {
    const range = encodeURIComponent(buildRange(tabName, 'A1:J1'));
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId,
    )}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`;
    await sheetsFetch(url, token, {
      method: 'POST',
      body: JSON.stringify({ values: rowsToAppend }),
    });
  }

  return fetchAllSheetLineupLogs(token, spreadsheetId, tabName);
}

export function mergeLineupLogs(
  sheetLogs: SheetLineupLogEntry[],
  localLogs: SheetLineupLogEntry[],
): SheetLineupLogEntry[] {
  const map = new Map<string, SheetLineupLogEntry>();
  for (const item of sheetLogs) {
    map.set(item.id, item);
  }
  for (const item of localLogs) {
    const existing = map.get(item.id);
    if (!existing || (existing.targetName === '對手玩家' && item.targetName !== '對手玩家')) {
      map.set(item.id, { ...item, rowIndex: existing?.rowIndex });
    }
  }
  return Array.from(map.values()).sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
}

export function exportPlayersToCsv(players: PlayerAccountRecord[], filenamePrefix = '數學挑戰王_玩家統計'): void {
  const escapeCsvCell = (val: string | number): string => {
    const safe = sanitizeSheetCellText(String(val ?? ''));
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const lines = [
    SHEET_HEADERS.map((h) => escapeCsvCell(h)).join(','),
    ...players.map((p) =>
      serializeRecordToCleanRow(p)
        .map((cell) => escapeCsvCell(cell))
        .join(','),
    ),
  ];

  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function mergePlayerLists(
  sheetPlayers: PlayerAccountRecord[],
  localPlayers: PlayerAccountRecord[],
): PlayerAccountRecord[] {
  const map = new Map<string, PlayerAccountRecord>();
  for (const p of sheetPlayers) {
    map.set(p.username.toLowerCase(), p);
  }
  for (const local of localPlayers) {
    const key = local.username.toLowerCase();
    const existing = map.get(key);
    if (!existing) {
      map.set(key, local);
      continue;
    }
    const localTime = parseTaipeiOrIsoTimestamp(local.updatedAt || '') || 0;
    const sheetTime = parseTaipeiOrIsoTimestamp(existing.updatedAt || '') || 0;
    const localMatches = local.totalWins + local.totalLosses;
    const sheetMatches = existing.totalWins + existing.totalLosses;
    const sheetHasDetails =
      Object.keys(existing.bossStats ?? {}).length > 0 ||
      Array.isArray(existing.clearedStageIds) ||
      (existing.history?.length ?? 0) > 0;
    const localHasDetails =
      Object.keys(local.bossStats ?? {}).length > 0 ||
      Array.isArray(local.clearedStageIds) ||
      (local.history?.length ?? 0) > 0;

    const unionCleared = Array.from(
      new Set([
        ...(Array.isArray(existing.clearedStageIds) ? existing.clearedStageIds : []),
        ...(Array.isArray(local.clearedStageIds) ? local.clearedStageIds : []),
      ]),
    );

    const mergedBossStats = mergeBossStatsMaps(existing.bossStats, local.bossStats);
    const mergedHistory = mergeMatchHistories(local.history, existing.history, 40);
    const mergedCleared = Array.from(
      new Set([
        ...unionCleared,
        ...BOSS_PROFILES.filter((b) => (mergedBossStats[b.id]?.wins ?? 0) > 0).map((b) => b.id),
      ]),
    );
    const mergedHighest = Math.max(
      existing.highestUnlockedStage || 1,
      local.highestUnlockedStage || 1,
      computeHighestUnlockedStage(mergedBossStats, mergedCleared),
    );
    const mergedAllDefeated = Math.max(
      Math.max(0, Math.round(existing.allDefeatedCount ?? 0)),
      Math.max(0, Math.round(local.allDefeatedCount ?? 0)),
    );

    if (
      localMatches > sheetMatches ||
      (localMatches === sheetMatches && localTime >= sheetTime)
    ) {
      map.set(key, {
        ...local,
        bossStats: mergedBossStats,
        clearedStageIds: mergedCleared,
        history: mergedHistory,
        allDefeatedCount: mergedAllDefeated,
        highestUnlockedStage: mergedHighest,
        statsSeparatedV2: Boolean(local.statsSeparatedV2 || existing.statsSeparatedV2),
        statsBaselineOffset: computeStatsBaselineOffset(
          {
            ...local,
            totalWins: Math.max(local.totalWins ?? 0, existing.totalWins ?? 0),
            totalLosses: Math.max(local.totalLosses ?? 0, existing.totalLosses ?? 0),
            totalSpankedBoss: Math.max(local.totalSpankedBoss ?? 0, existing.totalSpankedBoss ?? 0),
            totalSpankedByBoss: Math.max(local.totalSpankedByBoss ?? 0, existing.totalSpankedByBoss ?? 0),
            totalUltimateSpankedBoss: Math.max(
              local.totalUltimateSpankedBoss ?? 0,
              existing.totalUltimateSpankedBoss ?? 0,
            ),
            totalUltimateSpankedByBoss: Math.max(
              local.totalUltimateSpankedByBoss ?? 0,
              existing.totalUltimateSpankedByBoss ?? 0,
            ),
          },
          mergedBossStats,
        ),
        rowIndex: existing.rowIndex,
      });
    } else if (!sheetHasDetails && localHasDetails) {
      // Remote Google Sheet only stores aggregate totals; keep local per-stage progress and history
      const safeProtagonistId = /^protag_/.test(existing.selectedProtagonistId || '')
        ? existing.selectedProtagonistId
        : local.selectedProtagonistId;
      map.set(key, {
        ...existing,
        selectedProtagonistId: safeProtagonistId,
        clearedStageIds: mergedCleared,
        bossStats: mergedBossStats,
        statsBaselineOffset: computeStatsBaselineOffset(existing, mergedBossStats),
        protagonistPunishMap:
          local.protagonistPunishMap ?? existing.protagonistPunishMap,
        history: mergedHistory,
        allDefeatedCount: mergedAllDefeated,
        statsSeparatedV2: Boolean(local.statsSeparatedV2 || existing.statsSeparatedV2),
        highestUnlockedStage: mergedHighest,
        rowIndex: existing.rowIndex,
      });
    } else {
      map.set(key, {
        ...existing,
        bossStats: mergedBossStats,
        clearedStageIds: mergedCleared,
        history: mergedHistory,
        allDefeatedCount: mergedAllDefeated,
        highestUnlockedStage: mergedHighest,
        statsBaselineOffset: computeStatsBaselineOffset(existing, mergedBossStats),
        protagonistPunishMap:
          existing.protagonistPunishMap && Object.keys(existing.protagonistPunishMap).length > 0
            ? existing.protagonistPunishMap
            : local.protagonistPunishMap,
        statsSeparatedV2: Boolean(local.statsSeparatedV2 || existing.statsSeparatedV2),
        rowIndex: existing.rowIndex,
      });
    }
  }
  return Array.from(map.values());
}

export function saveLastSheetLink(info: SheetConnectionInfo | null): void {
  try {
    if (!info) {
      localStorage.removeItem(SHEET_LINK_STORAGE_KEY);
      return;
    }
    localStorage.setItem(SHEET_LINK_STORAGE_KEY, JSON.stringify(info));
  } catch {
    // Ignore storage error
  }
}

export function loadLastSheetLink(): SheetConnectionInfo | null {
  try {
    const raw = localStorage.getItem(SHEET_LINK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SheetConnectionInfo>;
    if (parsed.spreadsheetId && parsed.sheetName) {
      return {
        spreadsheetId: parsed.spreadsheetId,
        title: parsed.title || '已連結的 Google 試算表',
        sheetName: parsed.sheetName,
        spreadsheetUrl:
          parsed.spreadsheetUrl ||
          `https://docs.google.com/spreadsheets/d/${encodeURIComponent(parsed.spreadsheetId)}/edit`,
      };
    }
  } catch {
    // Ignore storage error
  }
  return null;
}

export function loadLocalAccounts(): PlayerAccountRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PlayerAccountRecord =>
        Boolean(item && typeof item === 'object' && typeof (item as PlayerAccountRecord).username === 'string'),
    );
  } catch {
    return [];
  }
}

export function saveLocalAccounts(accounts: PlayerAccountRecord[]): void {
  try {
    localStorage.setItem(LOCAL_ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota errors
  }
}

export const DEFAULT_PLAYER_SYNC_URL = '';

function cleanScriptUrl(raw: string | undefined): string {
  return (raw ?? '').trim().replace(/^['"]+|['"]+$/g, '');
}

export function getPlayerSyncEndpointDiagnostics(): {
  endpoint: string;
  source: 'env' | 'localStorage' | 'default' | 'none';
} {
  const envUrl = cleanScriptUrl(import.meta.env.VITE_PLAYER_SYNC_URL as string | undefined);
  if (envUrl && /^https:\/\/script\.google\.com\//.test(envUrl)) {
    return { endpoint: envUrl, source: 'env' };
  }
  try {
    const saved = cleanScriptUrl(localStorage.getItem(PLAYER_SYNC_URL_STORAGE_KEY) ?? '');
    if (saved && /^https:\/\/script\.google\.com\//.test(saved)) {
      return { endpoint: saved, source: 'localStorage' };
    }
  } catch {
    // Ignore storage errors
  }
  if (DEFAULT_PLAYER_SYNC_URL) {
    return { endpoint: DEFAULT_PLAYER_SYNC_URL, source: 'default' };
  }
  return { endpoint: '', source: 'none' };
}

export function getPlayerSyncEndpoint(): string {
  return getPlayerSyncEndpointDiagnostics().endpoint;
}

export function savePlayerSyncEndpoint(url: string): void {
  try {
    const trimmed = cleanScriptUrl(url);
    if (!trimmed) {
      localStorage.removeItem(PLAYER_SYNC_URL_STORAGE_KEY);
      return;
    }
    localStorage.setItem(PLAYER_SYNC_URL_STORAGE_KEY, trimmed);
  } catch {
    // Ignore storage errors
  }
}

export async function testRemoteAppsScriptConnection(
  urlOverride?: string,
): Promise<{ ok: boolean; message: string }> {
  const endpoint = cleanScriptUrl(urlOverride) || getPlayerSyncEndpoint();
  if (!endpoint) {
    return {
      ok: false,
      message: '尚未設定 Google Apps Script 網址，因此註冊與對戰都不會送出任何請求。',
    };
  }
  if (!/^https:\/\/script\.google\.com\/(?:a\/)?macros\/s\/.+\/exec(?:\?.*)?$/.test(endpoint)) {
    if (/\/dev(?:\?.*)?$/.test(endpoint)) {
      return {
        ok: false,
        message: '網址結尾目前是 /dev（測試版網址僅限本人登入預覽）；請改貼 /exec 正式部署網址！',
      };
    }
    return {
      ok: false,
      message: '網址格式不正確，需為 https://script.google.com/macros/s/.../exec 網頁應用程式網址。',
    };
  }

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      redirect: 'follow',
    });
    if (!res.ok) {
      return {
        ok: false,
        message: `Apps Script 回應 HTTP ${res.status}，請確認「誰可以存取」是否設為「所有人」。`,
      };
    }
    const text = await res.text();
    let parsed: { players?: unknown } | null = null;
    try {
      parsed = JSON.parse(text) as { players?: unknown };
    } catch {
      return {
        ok: false,
        message: 'Apps Script 未回傳 JSON（可能尚未授權或「誰可以存取」未設為「所有人」，被導向 Google 登入頁）。',
      };
    }
    if (!parsed || !Array.isArray(parsed.players)) {
      return {
        ok: false,
        message: 'Apps Script 回傳格式缺少 players 陣列，請確認已貼上最新版 doGet/doPost 腳本並「建立新版本」重新部署。',
      };
    }
    return {
      ok: true,
      message: `連線成功！Apps Script 已正常回應（試算表「玩家統計比較」目前有 ${parsed.players.length} 筆帳號）。`,
    };
  } catch {
    return {
      ok: false,
      message: '瀏覽器無法連線至該 Apps Script 網址（常見原因：「誰可以存取」未設為「所有人」導致 CORS 重導失敗，或網路阻擋）。',
    };
  }
}

// Client-side deduplication & per-key single-flight serialization so concurrent
// calls (e.g. register + initial render + logout) never race into duplicate rows.
const lastPlayerSyncSigMap = new Map<string, string>();
const inFlightPlayerSyncMap = new Map<string, Promise<void>>();
const pendingPlayerSyncMap = new Map<
  string,
  { username: string; row: (string | number)[]; sig: string }
>();
const lastMatchSyncSigMap = new Map<string, string>();
const lastLineupSyncSigMap = new Map<string, string>();

async function postAppsScriptPayload(
  endpoint: string,
  payload: Record<string, unknown>,
  keepalive = true,
): Promise<void> {
  await fetch(endpoint, {
    method: 'POST',
    mode: 'no-cors',
    keepalive,
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });
}

// Optional cross-device sync via owner's Google Apps Script Web App URL (no Google login needed by players)
export async function syncPlayerToRemoteSheet(
  account: PlayerAccountRecord,
  options?: { force?: boolean },
): Promise<void> {
  const endpoint = getPlayerSyncEndpoint();
  if (!endpoint) return;
  const userKey = normalizeSheetLookupKey(account.username);
  if (!userKey) return;

  const row = serializeRecordToCleanRow(account);
  const sigRow = [...row];
  sigRow[16] = '';
  const sig = JSON.stringify(sigRow);

  if (!options?.force && lastPlayerSyncSigMap.get(userKey) === sig) {
    return;
  }
  lastPlayerSyncSigMap.set(userKey, sig);

  if (inFlightPlayerSyncMap.has(userKey)) {
    pendingPlayerSyncMap.set(userKey, { username: account.username, row, sig });
    return inFlightPlayerSyncMap.get(userKey);
  }

  const runLoop = async () => {
    let current: { username: string; row: (string | number)[]; sig: string } | undefined = {
      username: account.username,
      row,
      sig,
    };
    while (current) {
      const sending = current;
      try {
        await postAppsScriptPayload(endpoint, {
          action: 'upsertStats',
          username: sending.username,
          row: sending.row,
        });
      } catch {
        if (lastPlayerSyncSigMap.get(userKey) === sending.sig) {
          lastPlayerSyncSigMap.delete(userKey);
        }
      }
      const nextPending = pendingPlayerSyncMap.get(userKey);
      if (nextPending) {
        pendingPlayerSyncMap.delete(userKey);
        current = nextPending;
      } else {
        current = undefined;
      }
    }
  };

  const promise = runLoop().finally(() => {
    inFlightPlayerSyncMap.delete(userKey);
  });
  inFlightPlayerSyncMap.set(userKey, promise);
  return promise;
}

export async function syncMatchLogToRemoteSheet(
  account: PlayerAccountRecord,
  match: SheetMatchRecord,
): Promise<void> {
  const endpoint = getPlayerSyncEndpoint();
  if (!endpoint) return;
  const userKey = normalizeSheetLookupKey(account.username);
  const matchKey = normalizeSheetLookupKey(match.id);
  if (!userKey || !matchKey) return;
  try {
    const row = serializeMatchLogToRow(account, match);
    const sig = JSON.stringify(row);
    const dedupKey = `${userKey}::${matchKey}`;
    if (lastMatchSyncSigMap.get(dedupKey) === sig) return;
    lastMatchSyncSigMap.set(dedupKey, sig);
    await postAppsScriptPayload(endpoint, {
      action: 'upsertMatchLog',
      matchId: match.id,
      username: account.username,
      row,
    });
  } catch {
    lastMatchSyncSigMap.delete(`${userKey}::${matchKey}`);
  }
}

export async function syncLineupLogToRemoteSheet(
  entry: SheetLineupLogEntry,
): Promise<void> {
  const endpoint = getPlayerSyncEndpoint();
  if (!endpoint) return;
  const entryKey = normalizeSheetLookupKey(entry.id);
  if (!entryKey) return;
  try {
    const row = serializeLineupLogToRow(entry);
    const sig = JSON.stringify(row);
    if (lastLineupSyncSigMap.get(entryKey) === sig) return;
    lastLineupSyncSigMap.set(entryKey, sig);
    await postAppsScriptPayload(endpoint, {
      action: 'upsertLineupLog',
      entryId: entry.id,
      row,
    });
  } catch {
    lastLineupSyncSigMap.delete(entryKey);
  }
}

export async function deletePlayerFromRemoteSheet(username: string): Promise<void> {
  const endpoint = getPlayerSyncEndpoint();
  const userKey = normalizeSheetLookupKey(username);
  if (userKey) {
    lastPlayerSyncSigMap.delete(userKey);
    pendingPlayerSyncMap.delete(userKey);
  }
  if (!endpoint) return;
  try {
    await postAppsScriptPayload(
      endpoint,
      {
        action: 'deletePlayer',
        username,
      },
      false,
    );
  } catch {
    // Fail silently so UI is never interrupted
  }
}

export async function fetchRemoteSheetPlayers(): Promise<PlayerAccountRecord[]> {
  const endpoint = getPlayerSyncEndpoint();
  if (!endpoint) return [];
  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      redirect: 'follow',
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { players?: Array<Record<string, unknown>> };
    if (!Array.isArray(data?.players)) return [];
    const results: PlayerAccountRecord[] = [];
    for (const p of data.players) {
      const username = unescapeSheetText(p.username);
      if (!username) continue;
      results.push({
        username,
        passwordHash: String(p.passwordHash ?? ''),
        nickname: String(p.nickname ?? username).trim() || username,
        instagram: unescapeSheetText(p.instagram),
        educationLevel: normalizeEducationLevel(String(p.educationLevel ?? '')),
        studyStatus: normalizeStudyStatus(String(p.studyStatus ?? '')),
        gender: normalizeGender(String(p.gender ?? '')),
        selectedProtagonistId: String(p.selectedProtagonistId ?? 'protag_1'),
        cash: 0,
        allDefeatedCount: Math.max(0, Number(p.allDefeatedCount ?? 0) || 0),
        totalWins: Number(p.totalWins ?? 0),
        totalLosses: Number(p.totalLosses ?? 0),
        totalSpankedBoss: Number(p.totalSpankedBoss ?? 0),
        totalSpankedByBoss: Number(p.totalSpankedByBoss ?? 0),
        totalUltimateSpankedBoss: Number(p.totalUltimateSpankedBoss ?? 0),
        totalUltimateSpankedByBoss: Number(p.totalUltimateSpankedByBoss ?? 0),
        highestUnlockedStage: Number(p.highestUnlockedStage ?? 1),
        bossCashMap: {},
        bossStats: {},
        history: [],
        createdAt: String(p.createdAt ?? ''),
        updatedAt: String(p.updatedAt ?? ''),
      });
    }
    return results;
  } catch {
    return [];
  }
}

export const APPS_SCRIPT_TEMPLATE = `function doGet(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('玩家統計比較');
  if (!sheet) {
    return ContentService.createTextOutput(JSON.stringify({ players: [] }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return ContentService.createTextOutput(JSON.stringify({ players: [] }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  var values = sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).getValues();
  var players = [];
  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    if (r[0]) {
      players.push({
        username: r[0],
        nickname: r[1],
        educationLevel: r[2],
        studyStatus: r[3],
        gender: r[4],
        selectedProtagonistId: r[5],
        allDefeatedCount: Number(r[6]) || 0,
        totalWins: Number(r[7]) || 0,
        totalLosses: Number(r[8]) || 0,
        totalSpankedBoss: Number(r[10]) || 0,
        totalSpankedByBoss: Number(r[11]) || 0,
        totalUltimateSpankedBoss: Number(r[12]) || 0,
        totalUltimateSpankedByBoss: Number(r[13]) || 0,
        highestUnlockedStage: Number(r[14]) || 1,
        createdAt: String(r[15] || ''),
        updatedAt: String(r[16] || ''),
        passwordHash: String(r[17] || ''),
        instagram: String(r[18] || ''),
      });
    }
  }
  return ContentService.createTextOutput(JSON.stringify({ players: players }))
    .setMimeType(ContentService.MimeType.JSON);
}

function normalizeSheetKey(v) {
  return String(v == null ? '' : v).replace(/^'+/, '').trim().toLowerCase();
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'BUSY' }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  try {
    var data = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (data.action === 'upsertStats' && data.username && Array.isArray(data.row)) {
      var sheet = ss.getSheetByName('玩家統計比較') || ss.insertSheet('玩家統計比較');
      var headers = ['帳號','暱稱','學歷','就學狀態','性別','出戰角色','全員失敗次數','總通關場','總失敗場','通關率','打屁股次數','被打屁股次數','終極打屁股次數','被終極打屁股次數','最高突破關卡','建立時間','最後更新時間','安全驗證','社群帳號'];
      if (sheet.getLastRow() === 0 || String(sheet.getRange(1, 11).getValue()).trim() !== '打屁股次數' || String(sheet.getRange(1, 13).getValue()).trim() !== '終極打屁股次數' || String(sheet.getRange(1, 14).getValue()).trim() !== '被終極打屁股次數' || String(sheet.getRange(1, 18).getValue()).trim() !== '安全驗證' || String(sheet.getRange(1, 19).getValue()).trim() !== '社群帳號') {
        sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      }
      var row = data.row.slice(0);
      if (row.length === 15) {
        row = row.slice(0, 12).concat([0, 0], row.slice(12));
      }
      while (row.length < headers.length) row.push('');
      if (row.length > headers.length) row = row.slice(0, headers.length);

      var targetKey = normalizeSheetKey(data.username);
      var values = sheet.getRange(1, 1, Math.max(1, sheet.getLastRow()), 1).getValues();
      var matchedRows = [];
      for (var i = 1; i < values.length; i++) {
        if (normalizeSheetKey(values[i][0]) === targetKey) {
          matchedRows.push(i + 1);
        }
      }
      if (matchedRows.length > 0) {
        sheet.getRange(matchedRows[0], 1, 1, row.length).setValues([row]);
        for (var d = matchedRows.length - 1; d >= 1; d--) {
          sheet.deleteRow(matchedRows[d]);
        }
      } else {
        sheet.appendRow(row);
      }
      return ContentService.createTextOutput(JSON.stringify({ ok: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (data.action === 'upsertMatchLog' && data.matchId && data.username && Array.isArray(data.row)) {
      var logSheet = ss.getSheetByName('對戰與懲罰紀錄') || ss.insertSheet('對戰與懲罰紀錄');
      var logHeaders = ['紀錄ID','測驗時間','玩家帳號','玩家暱稱','學歷','就學狀態','性別','出戰角色','挑戰模式','關主老師','測驗結果','懲罰狀態','懲罰明細','剩餘愛心數','測驗紀錄／評語','失敗題目'];
      if (logSheet.getLastRow() === 0 || String(logSheet.getRange(1, 8).getValue()).trim() !== '出戰角色' || String(logSheet.getRange(1, 12).getValue()).trim() !== '懲罰狀態' || String(logSheet.getRange(1, 16).getValue()).trim() !== '失敗題目') {
        logSheet.getRange(1, 1, 1, logHeaders.length).setValues([logHeaders]);
      }
      var logRow = data.row.slice(0);
      while (logRow.length < logHeaders.length) logRow.push('');
      if (logRow.length > logHeaders.length) logRow = logRow.slice(0, logHeaders.length);

      var matchKey = normalizeSheetKey(data.matchId);
      var userKey = normalizeSheetKey(data.username);
      var lastRow = Math.max(1, logSheet.getLastRow());
      var idAndUsers = logSheet.getRange(1, 1, lastRow, 3).getValues();
      var matchedLogRows = [];
      for (var j = 1; j < idAndUsers.length; j++) {
        if (
          normalizeSheetKey(idAndUsers[j][0]) === matchKey &&
          normalizeSheetKey(idAndUsers[j][2]) === userKey
        ) {
          matchedLogRows.push(j + 1);
        }
      }
      if (matchedLogRows.length > 0) {
        logSheet.getRange(matchedLogRows[0], 1, 1, logHeaders.length).setValues([logRow]);
        for (var dl = matchedLogRows.length - 1; dl >= 1; dl--) {
          logSheet.deleteRow(matchedLogRows[dl]);
        }
      } else {
        logSheet.appendRow(logRow);
      }
      return ContentService.createTextOutput(JSON.stringify({ ok: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (data.action === 'deletePlayer' && data.username) {
      var playerSheet = ss.getSheetByName('玩家統計比較');
      if (playerSheet) {
        var delKey = normalizeSheetKey(data.username);
        var pValues = playerSheet.getRange(1, 1, Math.max(1, playerSheet.getLastRow()), 1).getValues();
        for (var k = pValues.length - 1; k >= 1; k--) {
          if (normalizeSheetKey(pValues[k][0]) === delKey) {
            playerSheet.deleteRow(k + 1);
          }
        }
      }
      return ContentService.createTextOutput(JSON.stringify({ ok: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (data.action === 'upsertLineupLog' && data.entryId && Array.isArray(data.row)) {
      var lineupSheet = ss.getSheetByName('排隊打屁股紀錄') || ss.insertSheet('排隊打屁股紀錄');
      var lineupHeaders = ['紀錄ID','紀錄時間','房號','執行者帳號代碼','執行者暱稱','執行者角色','被送進帳號代碼','被送進暱稱','被送進角色','懲罰留言'];
      if (lineupSheet.getLastRow() === 0 || String(lineupSheet.getRange(1, 7).getValue()).trim() !== '被送進帳號代碼' || String(lineupSheet.getRange(1, 10).getValue()).trim() !== '懲罰留言') {
        lineupSheet.getRange(1, 1, 1, lineupHeaders.length).setValues([lineupHeaders]);
      }
      var lineupRow = data.row.slice(0);
      while (lineupRow.length < lineupHeaders.length) lineupRow.push('');
      if (lineupRow.length > lineupHeaders.length) lineupRow = lineupRow.slice(0, lineupHeaders.length);

      var lineupKey = normalizeSheetKey(data.entryId);
      var lLastRow = Math.max(1, lineupSheet.getLastRow());
      var lIds = lineupSheet.getRange(1, 1, lLastRow, 1).getValues();
      var matchedLineupRows = [];
      for (var m = 1; m < lIds.length; m++) {
        if (normalizeSheetKey(lIds[m][0]) === lineupKey) {
          matchedLineupRows.push(m + 1);
        }
      }
      if (matchedLineupRows.length > 0) {
        lineupSheet.getRange(matchedLineupRows[0], 1, 1, lineupHeaders.length).setValues([lineupRow]);
        for (var du = matchedLineupRows.length - 1; du >= 1; du--) {
          lineupSheet.deleteRow(matchedLineupRows[du]);
        }
      } else {
        lineupSheet.appendRow(lineupRow);
      }
      return ContentService.createTextOutput(JSON.stringify({ ok: true }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService.createTextOutput(JSON.stringify({ ok: false }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    try { lock.releaseLock(); } catch (err) {}
  }
}`;
