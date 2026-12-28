import React, { useEffect, useState } from 'react';
import { Monitor, X } from 'lucide-react';

const DISMISS_KEY = 'math_duel_hide_desktop_tip_v1';
const DISMISS_EVENT = 'math-duel-desktop-tip-dismissed';

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

interface DesktopPlayTipProps {
  compact?: boolean;
  className?: string;
}

export const DesktopPlayTip: React.FC<DesktopPlayTipProps> = ({
  compact = false,
  className = '',
}) => {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return readDismissed();
  });

  useEffect(() => {
    const sync = () => setDismissed(readDismissed());
    window.addEventListener(DISMISS_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(DISMISS_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  if (dismissed) return null;

  const handleDismiss = () => {
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage quota / privacy mode errors
    }
    setDismissed(true);
    window.dispatchEvent(new Event(DISMISS_EVENT));
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-amber-950/35 text-amber-100 lg:hidden ${
        compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2.5 text-xs'
      } ${className}`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <Monitor className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
        <p className="leading-snug">
          {compact ? (
            <>
              已切換為手機精簡版；使用<span className="font-bold text-amber-300">電腦版</span>或<span className="font-bold text-amber-300">橫向</span>遊玩，畫面更完整。
            </>
          ) : (
            <>
              建議使用<span className="font-bold text-amber-300">電腦版網頁</span>或將手機轉成<span className="font-bold text-amber-300">橫向</span>遊玩，對戰立繪與特效體驗更完整。
            </>
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="關閉提示"
        className={`inline-flex shrink-0 items-center justify-center rounded-lg text-amber-200/80 transition-colors hover:bg-amber-400/15 hover:text-amber-100 whitespace-nowrap ${
          compact ? 'min-h-[30px] min-w-[30px] px-1' : 'min-h-[34px] gap-1 px-2 text-[11px] font-bold'
        }`}
      >
        {!compact && <span>知道了</span>}
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
};
