import { useEffect } from 'react';

interface IntroOverlayProps {
  onEnter: () => void;
}

export function IntroOverlay({ onEnter }: IntroOverlayProps) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onEnter();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onEnter]);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-12 pointer-events-auto bg-gradient-to-t from-[#13141c]/82 via-[#13141c]/30 to-[#13141c]/40">
      <div className="flex items-center justify-between text-xs tracking-widest uppercase text-[#e9dfd2]/75">
        <span>Project Cherry</span>
        <span className="tabular-nums">January 16, 2027</span>
      </div>

      <div className="max-w-xl my-auto">
        <div className="w-10 h-px bg-[#f3c38d]/65 mb-4 sm:mb-5" aria-hidden="true" />
        <p className="font-display text-base sm:text-xl text-[#f3e1cc]/95 leading-relaxed mb-3 sm:mb-4 [text-wrap:balance]">
          Somewhere in this little world, there&apos;s a place made just for you.
        </p>
        <h1 className="font-display text-4xl sm:text-6xl font-normal tracking-tight text-[#fff7ed] mb-7 sm:mb-8">
          Welcome, Sania.
        </h1>
        <button
          type="button"
          data-start="true"
          onClick={(e) => {
            e.currentTarget.blur();
            onEnter();
          }}
          className="min-h-[48px] px-7 py-3.5 rounded-xl bg-[#f3c38d] text-[#221a14] font-medium text-base shadow-lg hover:bg-[#f7cfa1] active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f3c38d]"
        >
          Enter my little world
        </button>
      </div>

      <p className="text-xs text-[#e5dacb]/75 leading-relaxed">
        <span className="hidden sm:inline">
          WASD / Arrows to walk &middot; Drag to orbit &middot; Click floor or objects &middot; C to call Cherry &middot; T to play yarn
        </span>
        <span className="sm:hidden">
          Joystick or tap ground to walk &middot; Drag to look around &middot; Tap Cherry or objects to play
        </span>
      </p>
    </div>
  );
}
