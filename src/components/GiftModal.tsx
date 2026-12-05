import { Gift, Sparkles, X } from 'lucide-react';
import { MASTER_GIFT_CARD } from '../engine/wishes';

interface GiftModalProps {
  open: boolean;
  unwrapped: boolean;
  onUnwrap: () => void;
  onCelebrate: () => void;
  onClose: () => void;
}

export function GiftModal({
  open,
  unwrapped,
  onUnwrap,
  onCelebrate,
  onClose,
}: GiftModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="All Treasures Gift for Sania"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#121117]/78 pointer-events-auto p-4 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#221d24] border border-[#f3c38d]/45 p-6 sm:p-8 shadow-2xl my-auto">
        <div className="flex items-center justify-between gap-4 mb-4">
          <span className="text-xs font-medium tracking-wide text-[#f3c38d] tabular-nums">
            {MASTER_GIFT_CARD.badge}
          </span>
          <button
            type="button"
            aria-label="Close gift box"
            onClick={onClose}
            className="text-[#e8ddd0]/65 hover:text-[#fff6eb] p-1.5 rounded-lg hover:bg-[#2f2933] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!unwrapped ? (
          <div className="text-center py-4">
            <div className="mx-auto mb-5 w-24 h-24 rounded-2xl bg-[#2d242a] border border-[#f3c38d]/45 flex items-center justify-center shadow-lg">
              <Gift className="w-12 h-12 text-[#f3c38d]" />
            </div>
            <h2 className="font-display text-2xl text-[#fff6eb] mb-2">
              A Special Gift for Sania
            </h2>
            <p className="text-sm text-[#e8ddd0]/85 leading-relaxed mb-6">
              You found every starlight keepsake and sunlit butterfly across all four worlds! Tap below to unwrap your 14/14 reward.
            </p>
            <button
              type="button"
              data-testid="unwrap-gift-btn"
              onClick={onUnwrap}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#f3c38d] text-[#221a14] font-medium text-sm shadow-lg hover:bg-[#f7cfa1] cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Unwrap Gift</span>
            </button>
          </div>
        ) : (
          <div>
            <h2 className="font-display text-2xl text-[#fff6eb] mb-1">
              {MASTER_GIFT_CARD.title}
            </h2>
            <p className="text-xs text-[#e8ddd0]/75 mb-5">
              {MASTER_GIFT_CARD.subtitle}
            </p>

            <div className="space-y-3 mb-6">
              {MASTER_GIFT_CARD.highlights.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl bg-[#19161c] border border-[#f2dfc8]/15 px-4 py-3"
                >
                  <p className="text-sm font-medium text-[#f3c38d] mb-0.5">
                    {item.label}
                  </p>
                  <p className="text-xs sm:text-sm text-[#f4ebe0]/85 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#f2dfc8]/15">
              <button
                type="button"
                data-testid="celebrate-gift-btn"
                onClick={onCelebrate}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#f3c38d] text-[#221a14] font-medium text-sm hover:bg-[#f7cfa1] cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Celebrate with Cherry</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-[#f2dfc8]/20 text-sm text-[#e8ddd0] hover:bg-[#2f2933] cursor-pointer"
              >
                Keep Exploring
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
