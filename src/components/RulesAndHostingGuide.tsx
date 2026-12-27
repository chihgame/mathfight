import React from 'react';
import { BookOpen, Heart, AlertTriangle, Users, Swords, Zap } from 'lucide-react';
import {
  BOSS_PROFILES,
  GAME_CONFIG,
  getCharacterDuelStats,
  getProtagonistAbility,
} from '../shared/gameData';
import { PROTAGONIST_ROLES } from '../clientAssets';

export const RulesAndHostingGuide: React.FC = () => {
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <section className="rounded-2xl border border-slate-700/70 bg-[#162038] p-6 shadow-xl">
        <div className="flex items-center gap-2.5">
          <BookOpen className="h-5 w-5 text-amber-400" />
          <h2 className="text-xl font-black text-white">
            無限回合 HP / 羞恥對決規則說明
          </h2>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          玩家將與模擬真人作答的關主（共 {BOSS_PROFILES.length} 關，高強度快速搶答）或 1v1 連線對手進行
          <span className="font-bold text-amber-300">無限回合對戰</span>，不限制題目數量；每位角色皆有專屬且不同的{' '}
          <span className="font-bold text-emerald-300">HP</span> 與{' '}
          <span className="font-bold text-fuchsia-300">羞恥值</span>，直到其中一方任一數值歸零才分出勝負！
        </p>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-700 text-xs text-slate-400">
                <th className="py-2.5 pr-4 font-semibold">項目 / 狀況</th>
                <th className="py-2.5 pl-4 font-semibold text-amber-300">規則與數值</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-200">
              <tr>
                <td className="py-3 pr-4 font-bold text-white whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <Heart className="h-4 w-4 text-emerald-400" />
                    <span>雙血條與勝負懲罰</span>
                  </span>
                </td>
                <td className="py-3 pl-4">
                  全 {PROTAGONIST_ROLES.length} 位主角與 {BOSS_PROFILES.length} 位關主皆擁有獨立的 <span className="font-bold text-emerald-300">HP</span> 與{' '}
                  <span className="font-bold text-fuchsia-300">羞恥</span> 上限（且同一角色的兩個數值也不相同）。
                  <br />
                  ・HP 歸零 → 觸發<span className="font-bold text-amber-300">一般打屁股</span>（{GAME_CONFIG.MAX_PUNISH_HITS} 掌）
                  <br />
                  ・羞恥歸零 → 觸發<span className="font-bold text-fuchsia-300">終極打屁股</span>（{GAME_CONFIG.ULTIMATE_PUNISH_HITS} 掌）
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-bold text-white whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <Zap className="h-4 w-4 text-sky-400" />
                    <span>一般題目（攻擊 HP）</span>
                  </span>
                </td>
                <td className="py-3 pl-4 space-y-1 text-slate-200">
                  <div>・未在打屁股狀態且雙方答對：快者攻擊，慢者防守減少 <span className="font-mono-num font-bold text-sky-300">{GAME_CONFIG.NORMAL_DMG_BOTH_CORRECT_SLOW} HP</span></div>
                  <div>・雙方答錯：沒有事情發生</div>
                  <div>・未在打屁股狀態且答錯較快：一般攻擊，減少 <span className="font-mono-num font-bold text-amber-300">{GAME_CONFIG.NORMAL_DMG_WRONG_FAST} HP</span></div>
                  <div>・未在打屁股狀態且答錯較慢：大攻擊，減少 <span className="font-mono-num font-bold text-rose-300">{GAME_CONFIG.NORMAL_DMG_WRONG_SLOW} HP</span></div>
                  <div className="text-fuchsia-200">・若受擊方已處於「打屁股狀態」：改扣羞恥值（<span className="font-mono-num font-bold">{GAME_CONFIG.NORMAL_SPANK_BOTH_CORRECT_SHAME} / {GAME_CONFIG.NORMAL_SPANK_WRONG_FAST_SHAME} / {GAME_CONFIG.NORMAL_SPANK_WRONG_SLOW_SHAME}</span>），並顯示手掌落在屁股上方！</div>
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-bold text-white whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 text-pink-400" />
                    <span>特殊題目（打屁股／粉紅外框）</span>
                  </span>
                </td>
                <td className="py-3 pl-4 space-y-1 text-pink-100">
                  <div className="font-bold text-pink-300">・辨識方式：對戰畫面不會跳出額外文字提醒，只要題目出現「粉紅色外框」即為打屁股特殊題！</div>
                  <div>・雙方答對：慢者未在打屁股狀態 → 減少 <span className="font-mono-num font-bold text-sky-300">{GAME_CONFIG.SPECIAL_DMG_BOTH_CORRECT_HP} HP</span>；已在打屁股狀態 → 減少 <span className="font-mono-num font-bold text-fuchsia-300">{GAME_CONFIG.SPECIAL_DMG_BOTH_CORRECT_SHAME} 羞恥</span></div>
                  <div>・雙方答錯：沒有事情發生</div>
                  <div>・答錯較快、答對較慢：未在打屁股狀態 → <span className="font-bold text-pink-300">進入打屁股狀態</span>；已在打屁股狀態 → 減少 <span className="font-mono-num font-bold text-fuchsia-300">{GAME_CONFIG.SPECIAL_DMG_WRONG_FAST_SHAME} 羞恥</span></div>
                  <div>・答對較快、答錯較慢：未在打屁股狀態 → 進入打屁股狀態並減少 <span className="font-mono-num font-bold text-rose-300">{GAME_CONFIG.SPECIAL_DMG_WRONG_SLOW_HP} HP + {GAME_CONFIG.SPECIAL_DMG_WRONG_SLOW_SHAME} 羞恥</span>；已在打屁股狀態 → 重擊減少 <span className="font-mono-num font-bold text-fuchsia-300">{GAME_CONFIG.SPECIAL_DMG_WRONG_SLOW_IN_SPANK_SHAME} 羞恥</span></div>
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-bold text-white whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <Swords className="h-4 w-4 text-sky-400" />
                    <span>介面呈現與回復條件</span>
                  </span>
                </td>
                <td className="py-3 pl-4 space-y-1 text-sky-200">
                  <div>・對戰中不顯示「誰快誰慢」或作答秒數提示，系統會自動於後台比較速度並直接結算結果，讓你專注於放大角色圖上的攻擊與手掌打屁股特效。</div>
                  <div>・處於「打屁股狀態」時，唯有<span className="font-bold text-white">答對且贏下該回合</span>（對手答錯，或雙方都答對但己方作答更快），才能回復為一般狀態！</div>
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-bold text-white whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-emerald-400" />
                    <span>主角輪替與 1v1 連線</span>
                  </span>
                </td>
                <td className="py-3 pl-4 text-slate-200">
                  單人與連線皆支援 {PROTAGONIST_ROLES.length} 位主角專屬技能切換。若角色在對決中敗北受罰，請先切換其他主角繼續迎戰；全員受罰後可於結算畫面重新開始。
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-6 border-t border-slate-800 pt-5">
          <h3 className="text-sm font-black text-white">
            全 {PROTAGONIST_ROLES.length} 位主角專屬能力一覽（加秒技能上限 +3 秒）
          </h3>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {PROTAGONIST_ROLES.map((role) => {
              const ability = getProtagonistAbility(role.id);
              const duelStats = getCharacterDuelStats(role.id);
              return (
                <div
                  key={role.id}
                  className="rounded-xl border border-slate-700/70 bg-[#0E1629] px-3.5 py-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-black text-white">
                      {role.name} · <span className="font-semibold text-slate-400">{role.tagline}</span>
                    </span>
                    <span className="font-bold text-amber-300">{ability.name}</span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 font-mono-num text-[11px] font-bold">
                    <span className="text-emerald-300">HP {duelStats.maxHp}</span>
                    <span className="text-slate-600">/</span>
                    <span className="text-fuchsia-300">羞恥 {duelStats.maxShame}</span>
                  </div>
                  <p className="mt-1 leading-relaxed text-slate-300">{ability.summary}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-6 border-t border-slate-800 pt-5">
          <h3 className="text-sm font-black text-white">
            全 {BOSS_PROFILES.length} 位關主專屬 HP / 羞恥值一覽
          </h3>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 md:grid-cols-3">
            {BOSS_PROFILES.map((boss) => {
              const duelStats = getCharacterDuelStats(boss.id);
              return (
                <div
                  key={boss.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-700/70 bg-[#0E1629] px-3 py-2 text-xs"
                >
                  <span className="truncate font-bold text-white">
                    {boss.stageNumber}. {boss.name}
                  </span>
                  <span className="shrink-0 font-mono-num text-[11px] font-bold">
                    <span className="text-emerald-300">HP {duelStats.maxHp}</span>
                    <span className="mx-1 text-slate-600">/</span>
                    <span className="text-fuchsia-300">羞恥 {duelStats.maxShame}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
