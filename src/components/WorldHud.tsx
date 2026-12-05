import { ChevronDown, ChevronUp, Pause, RotateCcw, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { BIRTHDAY_MESSAGE, WORLD_META, WORLD_ORDER } from '../engine/physics';
import { useWorldStore } from '../state/useWorldStore';
import type { WorldId } from '../types/world';
import { MobileJoystick } from './MobileJoystick';

interface WorldHudProps {
  onSelectWorld: (world: WorldId) => void;
  onInteract: () => void;
  onMakeWish: () => void;
  onToggleMute: () => void;
  onVolumeChange: (v: number) => void;
  onRestart: () => void;
  onJoystickMove: (x: number, y: number) => void;
}

export function WorldHud({
  onSelectWorld,
  onInteract,
  onMakeWish,
  onToggleMute,
  onVolumeChange,
  onRestart,
  onJoystickMove,
}: WorldHudProps) {
  const mode = useWorldStore((s) => s.mode);
  const currentWorld = useWorldStore((s) => s.currentWorld);
  const nearby = useWorldStore((s) => s.nearbyInteractable);
  const activeNote = useWorldStore((s) => s.activeNote);
  const birthdayCakeStage = useWorldStore((s) => s.birthdayCakeStage);
  const birthdayLetterOpen = useWorldStore((s) => s.birthdayLetterOpen);
  const muted = useWorldStore((s) => s.muted);
  const volume = useWorldStore((s) => s.volume);
  const hudCollapsed = useWorldStore((s) => s.hudCollapsed);
  const windowFocused = useWorldStore((s) => s.windowFocused);
  const sittingOnBench = useWorldStore((s) => s.sittingOnBench);

  const setMode = useWorldStore((s) => s.setMode);
  const showNote = useWorldStore((s) => s.showNote);
  const toggleHudCollapsed = useWorldStore((s) => s.toggleHudCollapsed);
  const setBirthdayLetterOpen = useWorldStore((s) => s.setBirthdayLetterOpen);

  if (mode === 'title') return null;

  const meta = WORLD_META[currentWorld];

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* Top Row: Quiet World Header + Compact Utility Buttons */}
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-none px-3.5 py-2 rounded-xl bg-[#1a1820]/75 border border-[#f2e2cf]/15 shadow-md">
          <p className="font-display text-base sm:text-lg text-[#fff6eb] leading-tight">
            0{meta.order}. {meta.title}
          </p>
          <p className="text-xs text-[#e8ddd0]/85 mt-0.5">
            {meta.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-10 h-10 rounded-lg bg-[#1c1a22]/85 border border-[#f3e5d5]/15 text-[#f6efe6] flex items-center justify-center hover:bg-[#2a2632] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            aria-label={mode === 'paused' ? 'Resume' : 'Pause'}
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              const next = mode === 'paused' ? 'playing' : 'paused';
              setMode(next);
              document.body.dataset.state = next;
            }}
            className="w-10 h-10 rounded-lg bg-[#1c1a22]/85 border border-[#f3e5d5]/15 text-[#f6efe6] flex items-center justify-center hover:bg-[#2a2632] transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Upper Story Note Toast (keeps center 3D scene unobstructed) */}
      <div className="flex flex-col items-center gap-3 mt-2 mb-auto pointer-events-none">
        {activeNote && !birthdayLetterOpen && (
          <div
            role="status"
            className="pointer-events-auto max-w-md mx-4 px-5 py-3 rounded-xl bg-[#1b1921]/88 border border-[#f2dfc8]/20 text-center shadow-xl"
          >
            <div className="flex items-center justify-between gap-4 mb-1">
              <span className="font-display text-sm text-[#f3c38d] mx-auto pl-5">
                {activeNote.title}
              </span>
              <button
                type="button"
                aria-label="Close story note"
                onClick={() => showNote(null)}
                className="text-[#e8ddd0]/60 hover:text-[#fff6eb] p-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-[#f4ebe0]/90 leading-relaxed">
              {activeNote.body}
            </p>
          </div>
        )}
      </div>

      {/* Bottom Area: Prompts, Mobile Joystick & Collapsible Bottom Dock */}
      <div className="flex flex-col items-center gap-3 w-full">
        {/* Birthday Cake "Make a wish" action */}
        {currentWorld === 'birthday' && birthdayCakeStage === 'lit' && !birthdayLetterOpen && (
          <button
            type="button"
            data-testid="make-a-wish-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onMakeWish();
            }}
            className="pointer-events-auto flex items-center gap-2 px-6 py-3 rounded-xl bg-[#f3c38d] text-[#221a14] font-medium text-sm shadow-lg hover:bg-[#f7cfa1] transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Make a wish</span>
          </button>
        )}

        {/* Proximity Interaction Prompt or Exit Focus Prompt */}
        {(windowFocused || sittingOnBench) ? (
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onInteract();
            }}
            className="pointer-events-auto px-4 py-2 rounded-lg bg-[#1d1b23]/88 border border-[#f3dfc9]/25 text-xs sm:text-sm text-[#fff4e6] hover:bg-[#2a2632] transition-colors cursor-pointer"
          >
            {windowFocused ? 'Step back from window (Esc / E)' : 'Stand up (Esc / E)'}
          </button>
        ) : (
          nearby && !(currentWorld === 'birthday' && birthdayCakeStage === 'lit') && (
            <button
              type="button"
              data-testid="interact-prompt"
              onClick={(e) => {
                e.currentTarget.blur();
                onInteract();
              }}
              className="pointer-events-auto px-4 py-2 rounded-lg bg-[#1d1b23]/88 border border-[#f3c38d]/45 text-xs sm:text-sm text-[#fff4e6] hover:bg-[#2a2632] transition-colors cursor-pointer shadow-md"
            >
              <span className="text-[#f3c38d] font-semibold mr-2">[E]</span>
              <span>{nearby.actionHint}</span>
            </button>
          )
        )}

        {/* Mobile Virtual Joystick (visible on touch/small screens) */}
        <div className="w-full flex items-end justify-between sm:hidden">
          <MobileJoystick onMove={onJoystickMove} />
        </div>

        {/* Collapsible Bottom World & Controls Dock */}
        <div className="flex flex-col items-center pointer-events-auto max-w-[min(860px,95vw)]">
          <button
            type="button"
            aria-label={hudCollapsed ? 'Show Controls' : 'Hide Controls'}
            onClick={(e) => {
              e.currentTarget.blur();
              toggleHudCollapsed();
            }}
            className="px-3 py-1 rounded-t-lg bg-[#1a1820]/85 border border-b-0 border-[#f2e2cf]/15 text-[11px] text-[#e8ddd0]/80 hover:text-[#fff6eb] flex items-center gap-1 cursor-pointer"
          >
            {hudCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Show Controls</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Hide Controls</span>
              </>
            )}
          </button>

          {!hudCollapsed && (
            <nav
              aria-label="World Navigation"
              className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-3 py-2 rounded-xl bg-[#1a1820]/90 border border-[#f2e2cf]/15 shadow-xl"
            >
              {WORLD_ORDER.map((wId) => {
                const w = WORLD_META[wId];
                const active = wId === currentWorld;
                return (
                  <button
                    key={wId}
                    type="button"
                    data-world={wId}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectWorld(wId);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#f3c38d] text-[#221a14]'
                        : 'text-[#e8ddd0]/85 hover:bg-[#2a2632] hover:text-[#fff6eb]'
                    }`}
                  >
                    {w.order}. {w.title.replace('The ', '')}
                  </button>
                );
              })}

              <div className="hidden sm:flex items-center gap-2 pl-2 ml-1 border-l border-[#f2e2cf]/15">
                <label htmlFor="world-volume" className="sr-only">
                  Volume
                </label>
                <input
                  id="world-volume"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                  className="w-16 accent-[#f3c38d] cursor-pointer"
                />
                <button
                  type="button"
                  aria-label="Restart experience"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRestart();
                  }}
                  className="p-1.5 rounded-md text-[#e8ddd0]/75 hover:text-[#fff6eb] hover:bg-[#2a2632] cursor-pointer"
                  title="Restart experience"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </nav>
          )}
        </div>
      </div>

      {/* Pause Modal */}
      {mode === 'paused' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Paused"
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#121117]/75 pointer-events-auto p-6"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#1f1c25] border border-[#f2dfc8]/20 p-7 text-center shadow-2xl">
            <h2 className="font-display text-2xl text-[#fff6eb] mb-2">A Quiet Pause</h2>
            <p className="text-sm text-[#e8ddd0]/75 mb-6">
              Take all the time you like exploring Sania&apos;s little world.
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMode('playing');
                  document.body.dataset.state = 'playing';
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#f3c38d] text-[#221a14] font-medium text-sm hover:bg-[#f7cfa1] cursor-pointer"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => onSelectWorld(currentWorld)}
                className="w-full py-2.5 px-4 rounded-xl bg-[#2a2632] text-[#f6efe6] font-medium text-sm hover:bg-[#35303f] cursor-pointer"
              >
                Continue Exploring
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full py-2.5 px-4 rounded-xl border border-[#f2dfc8]/20 text-[#e8ddd0] text-sm hover:bg-[#2a2632] cursor-pointer"
              >
                Return to Beginning
              </button>
            </div>
            <p className="text-xs text-[#e8ddd0]/55 mt-5">
              WASD / Arrows &middot; Drag to orbit &middot; E to interact &middot; 1-4 switch worlds
            </p>
          </div>
        </div>
      )}

      {/* Personalized Birthday Message Letter */}
      {birthdayLetterOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Birthday Message for Sania"
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#121117]/78 pointer-events-auto p-4 sm:p-8 overflow-y-auto"
        >
          <div className="w-full max-w-xl rounded-2xl bg-[#221d24] border border-[#f3c38d]/35 p-6 sm:p-10 shadow-2xl my-auto">
            <div className="flex items-center justify-between gap-4 mb-5">
              <span className="text-xs tracking-wide text-[#f3c38d]">
                January 16, 2027
              </span>
              <button
                type="button"
                aria-label="Close birthday letter"
                onClick={() => setBirthdayLetterOpen(false)}
                className="text-[#e8ddd0]/70 hover:text-[#fff6eb] p-1.5 rounded-lg hover:bg-[#2f2933] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="font-display text-base sm:text-lg text-[#fdf5eb] leading-relaxed whitespace-pre-line">
              {BIRTHDAY_MESSAGE}
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-[#f2dfc8]/15">
              <button
                type="button"
                onClick={() => setBirthdayLetterOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-[#f3c38d] text-[#221a14] font-medium text-sm hover:bg-[#f7cfa1] cursor-pointer"
              >
                Keep Exploring
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="px-4 py-2.5 rounded-xl border border-[#f2dfc8]/20 text-[#e8ddd0] text-sm hover:bg-[#2f2933] cursor-pointer"
              >
                Replay from Beginning
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
