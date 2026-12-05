import { useEffect, useRef, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { isValidWishText, MAX_WISH_LENGTH, sanitizeWishText } from '../engine/wishes';

interface WishModalProps {
  open: boolean;
  onClose: () => void;
  onSubmitWish: (wishText: string) => void;
}

export function WishModal({ open, onClose, onSubmitWish }: WishModalProps) {
  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) {
      setText('');
      const id = window.setTimeout(() => textareaRef.current?.focus(), 40);
      return () => clearTimeout(id);
    }
  }, [open]);

  if (!open) return null;

  const canSubmit = isValidWishText(text);

  const handleConfirm = () => {
    const cleaned = sanitizeWishText(text);
    if (!cleaned) return;
    onSubmitWish(cleaned);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Make a Birthday Wish"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#121117]/74 pointer-events-auto p-4 sm:p-6"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#221d24] border border-[#f3c38d]/35 p-6 sm:p-8 shadow-2xl">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <p className="text-xs tracking-wide text-[#f3c38d] mb-1">
              January 16, 2027
            </p>
            <h2 className="font-display text-xl sm:text-2xl text-[#fff6eb]">
              Make a Birthday Wish
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close wish prompt"
            onClick={onClose}
            className="text-[#e8ddd0]/65 hover:text-[#fff6eb] p-1.5 rounded-lg hover:bg-[#2f2933] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-[#e8ddd0]/85 leading-relaxed mb-4">
          Before you blow out the candles, write a quiet birthday wish in the sunset breeze.
        </p>

        <label htmlFor="sania-wish-input" className="sr-only">
          Your birthday wish
        </label>
        <textarea
          ref={textareaRef}
          id="sania-wish-input"
          data-testid="wish-textarea"
          value={text}
          maxLength={MAX_WISH_LENGTH}
          rows={4}
          placeholder="Type your birthday wish here..."
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && canSubmit) {
              e.preventDefault();
              handleConfirm();
            }
          }}
          className="w-full rounded-xl bg-[#18151b] border border-[#f2dfc8]/20 px-4 py-3 text-sm text-[#fff6eb] placeholder-[#e8ddd0]/40 focus:outline-none focus:border-[#f3c38d]/70 resize-none"
        />

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-[#f2dfc8]/20 text-sm text-[#e8ddd0]/85 hover:bg-[#2f2933] cursor-pointer"
          >
            Not yet
          </button>
          <button
            type="button"
            data-testid="submit-wish-btn"
            disabled={!canSubmit}
            onClick={handleConfirm}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#f3c38d] text-[#221a14] font-medium text-sm shadow-lg hover:bg-[#f7cfa1] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Make the Wish</span>
          </button>
        </div>
      </div>
    </div>
  );
}
