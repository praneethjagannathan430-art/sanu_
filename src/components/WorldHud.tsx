import { useRef } from 'react';
import {
  Cat,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Eye,
  Gift,
  Pause,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getTotalCollectionProgress, getWorldCollectionProgress } from '../engine/gameplay';
import { BIRTHDAY_MESSAGE, WORLD_META, WORLD_ORDER } from '../engine/physics';
import { useWorldStore } from '../state/useWorldStore';
import type { WorldId } from '../types/world';
import { GiftModal } from './GiftModal';
import { MobileJoystick } from './MobileJoystick';
import { WishModal } from './WishModal';

const MOBILE_WORLD_SHORT: Record<WorldId, string> = {
  bedroom: 'Bedroom',
  garden: 'Garden',
  cottage: 'Cottage',
  birthday: 'Birthday',
};

interface WorldHudProps {
  onSelectWorld: (world: WorldId) => void;
  onInteract: () => void;
  onCallCherry: () => void;
  onTossYarn: () => void;
  onMakeWish: () => void;
  onSubmitWish: (wishText: string) => void;
  onCelebrateGift: () => void;
  onLaunchFireworks: () => void;
  onInspectFace: () => void;
  onToggleMute: () => void;
  onVolumeChange: (v: number) => void;
  onRestart: () => void;
  onJoystickMove: (x: number, y: number) => void;
}

export function WorldHud({
  onSelectWorld,
  onInteract,
  onCallCherry,
  onTossYarn,
  onMakeWish,
  onSubmitWish,
  onCelebrateGift,
  onLaunchFireworks,
  onInspectFace,
  onToggleMute,
  onVolumeChange,
  onRestart,
  onJoystickMove,
}: WorldHudProps) {
  const secretTapRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });

  const mode = useWorldStore((s) => s.mode);
  const currentWorld = useWorldStore((s) => s.currentWorld);
  const nearby = useWorldStore((s) => s.nearbyInteractable);
  const activeNote = useWorldStore((s) => s.activeNote);
  const birthdayCakeStage = useWorldStore((s) => s.birthdayCakeStage);
  const birthdayLetterOpen = useWorldStore((s) => s.birthdayLetterOpen);
  const wishModalOpen = useWorldStore((s) => s.wishModalOpen);
  const giftModalOpen = useWorldStore((s) => s.giftModalOpen);
  const giftUnlocked = useWorldStore((s) => s.giftUnlocked);
  const giftUnwrapped = useWorldStore((s) => s.giftUnwrapped);
  const creatorWishesOpen = useWorldStore((s) => s.creatorWishesOpen);
  const collectedIds = useWorldStore((s) => s.collectedIds);
  const scorePoints = useWorldStore((s) => s.scorePoints);
  const muted = useWorldStore((s) => s.muted);
  const volume = useWorldStore((s) => s.volume);
  const hudCollapsed = useWorldStore((s) => s.hudCollapsed);
  const windowFocused = useWorldStore((s) => s.windowFocused);
  const sittingOnBench = useWorldStore((s) => s.sittingOnBench);

  const setMode = useWorldStore((s) => s.setMode);
  const showNote = useWorldStore((s) => s.showNote);
  const toggleHudCollapsed = useWorldStore((s) => s.toggleHudCollapsed);
  const setBirthdayLetterOpen = useWorldStore((s) => s.setBirthdayLetterOpen);
  const setWishModalOpen = useWorldStore((s) => s.setWishModalOpen);
  const setGiftModalOpen = useWorldStore((s) => s.setGiftModalOpen);
  const setGiftUnwrapped = useWorldStore((s) => s.setGiftUnwrapped);
  const setCreatorWishesOpen = useWorldStore((s) => s.setCreatorWishesOpen);

  if (mode === 'title') return null;

  const meta = WORLD_META[currentWorld];
  const worldProg = getWorldCollectionProgress(currentWorld, collectedIds);
  const totalProg = getTotalCollectionProgress(collectedIds);
  const anyOverlayOpen =
    birthdayLetterOpen || wishModalOpen || giftModalOpen || creatorWishesOpen;

  const handleSecretDateTap = () => {
    const now = Date.now();
    if (now - secretTapRef.current.lastAt > 3000) {
      secretTapRef.current.count = 1;
    } else {
      secretTapRef.current.count += 1;
    }
    secretTapRef.current.lastAt = now;
    if (secretTapRef.current.count >= 5) {
      secretTapRef.current.count = 0;
      setCreatorWishesOpen(true);
    }
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-6">
      {/* Top Row: Quiet World Header + Game Progress + Compact Utility Buttons */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        <div className="pointer-events-none px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-[#1a1820]/84 border border-[#f2e2cf]/18 shadow-md max-w-[60vw] sm:max-w-none">
          <p className="font-display text-sm sm:text-lg text-[#fff6eb] leading-tight truncate">
            0{meta.order}. {meta.title}
          </p>
          <p className="hidden sm:block text-xs text-[#e8ddd0]/85 mt-0.5">
            {meta.subtitle}
          </p>
          <p
            data-testid="world-progress"
            className="text-[11px] text-[#f3c38d] mt-0.5 sm:mt-1 font-medium tabular-nums tracking-wide truncate"
          >
            <span className="sm:hidden">
              {worldProg.collected}/{worldProg.total} &middot; {totalProg.collected}/{totalProg.total} &middot; {scorePoints} pts
            </span>
            <span className="hidden sm:inline">
              {worldProg.collected}/{worldProg.total} {meta.objectiveLabel} &middot; {totalProg.collected}/{totalProg.total} &middot; {scorePoints} pts
            </span>
          </p>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
          {giftUnlocked && (
            <button
              type="button"
              data-testid="open-gift-btn"
              aria-label="Open 14/14 gift"
              title="Open 14/14 Treasure Gift"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setGiftModalOpen(true);
              }}
              className="h-11 sm:h-10 min-w-[44px] sm:min-w-0 px-2.5 sm:px-3 rounded-lg bg-[#2a221d]/90 border border-[#f3c38d]/45 text-[#f3c38d] text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-[#382d25] transition-colors cursor-pointer"
            >
              <Gift className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Gift</span>
            </button>
          )}
          <button
            type="button"
            data-testid="see-sania-btn"
            aria-label="See Sania's reaction"
            title="See Sania's amazed reaction (F)"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onInspectFace();
            }}
            className="h-11 sm:h-10 min-w-[44px] sm:min-w-0 px-2.5 sm:px-3 rounded-lg bg-[#1c1a22]/85 border border-[#f3e5d5]/15 text-[#f6efe6] text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-[#2a2632] transition-colors cursor-pointer"
          >
            <Eye className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#f3c38d]" />
            <span className="hidden sm:inline">See Sania</span>
          </button>
          <button
            type="button"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-11 h-11 sm:w-10 sm:h-10 rounded-lg bg-[#1c1a22]/85 border border-[#f3e5d5]/15 text-[#f6efe6] flex items-center justify-center hover:bg-[#2a2632] transition-colors cursor-pointer"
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
            className="w-11 h-11 sm:w-10 sm:h-10 rounded-lg bg-[#1c1a22]/85 border border-[#f3e5d5]/15 text-[#f6efe6] flex items-center justify-center hover:bg-[#2a2632] transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Upper Story Note Toast (keeps center 3D scene unobstructed) */}
      <div className="flex flex-col items-center gap-3 mt-2 mb-auto pointer-events-none">
        {activeNote && !anyOverlayOpen && (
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

      {/* Bottom Area: Prompts, Mobile Thumb Controls & Single-Row Bottom Dock */}
      <div className="flex flex-col items-center gap-2 sm:gap-3 w-full">
        {/* Desktop Action Prompts Row */}
        <div className="hidden sm:flex flex-wrap items-center justify-center gap-2">
          {(windowFocused || sittingOnBench) ? (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onInteract();
              }}
              className="pointer-events-auto px-4 py-2 rounded-lg bg-[#1d1b23]/88 border border-[#f3dfc9]/25 text-sm text-[#fff4e6] hover:bg-[#2a2632] transition-colors cursor-pointer"
            >
              {windowFocused ? 'Step back from window (Esc / E)' : 'Stand up (Esc / E)'}
            </button>
          ) : !anyOverlayOpen ? (
            <>
              <button
                type="button"
                data-testid="call-cherry-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCallCherry();
                }}
                className="pointer-events-auto flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1d1b23]/88 border border-[#f3dfc9]/20 text-xs sm:text-sm text-[#f7ebde] hover:bg-[#2a2632] transition-colors cursor-pointer shadow-md"
              >
                <Cat className="w-3.5 h-3.5 text-[#f3c38d]" />
                <span>Call Cherry</span>
                <span className="text-[#f3c38d]/80 text-xs">[C]</span>
              </button>
              <button
                type="button"
                data-testid="play-yarn-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTossYarn();
                }}
                className="pointer-events-auto flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1d1b23]/88 border border-[#f3dfc9]/20 text-xs sm:text-sm text-[#f7ebde] hover:bg-[#2a2632] transition-colors cursor-pointer shadow-md"
              >
                <CircleDot className="w-3.5 h-3.5 text-[#f08b7d]" />
                <span>Play Yarn</span>
                <span className="text-[#f3c38d]/80 text-xs">[T]</span>
              </button>
              {currentWorld === 'birthday' && birthdayCakeStage === 'lit' && (
                <button
                  type="button"
                  data-testid="make-a-wish-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onMakeWish();
                  }}
                  className="pointer-events-auto flex items-center gap-2 px-5 py-2 rounded-lg bg-[#f3c38d] text-[#221a14] font-medium text-sm shadow-lg hover:bg-[#f7cfa1] transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Make a wish</span>
                </button>
              )}
              {nearby && !(currentWorld === 'birthday' && birthdayCakeStage === 'lit') && (
                <button
                  type="button"
                  data-testid="interact-prompt"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onInteract();
                  }}
                  className="pointer-events-auto px-4 py-2 rounded-lg bg-[#1d1b23]/88 border border-[#f3c38d]/50 text-sm text-[#fff4e6] hover:bg-[#2a2632] transition-colors cursor-pointer shadow-md"
                >
                  <span className="text-[#f3c38d] font-semibold mr-2">[E]</span>
                  <span>{nearby.actionHint}</span>
                </button>
              )}
              {currentWorld === 'birthday' && (
                <button
                  type="button"
                  data-testid="launch-fireworks-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onLaunchFireworks();
                  }}
                  className="pointer-events-auto flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#221d28]/90 border border-[#f3c38d]/45 text-[#fff4e6] font-medium text-sm shadow-md hover:bg-[#2f2837] transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#f3c38d]" />
                  <span>Launch Fireworks</span>
                </button>
              )}
            </>
          ) : null}
        </div>

        {/* Mobile Dual-Thumb Controls: Left Joystick + Right Thumb Action Cluster */}
        {!anyOverlayOpen && (
          <div className="w-full flex items-end justify-between sm:hidden gap-3 px-0.5">
            <MobileJoystick onMove={onJoystickMove} />

            <div className="flex flex-col items-end gap-2 pointer-events-auto max-w-[58vw]">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="mobile-call-cherry-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onCallCherry();
                  }}
                  className="min-h-[44px] px-3 rounded-xl bg-[#1d1b23]/85 border border-[#f3dfc9]/25 text-xs font-medium text-[#fff4e6] flex items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
                >
                  <Cat className="w-3.5 h-3.5 text-[#f3c38d]" />
                  <span>Call</span>
                </button>
                <button
                  type="button"
                  data-testid="mobile-play-yarn-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTossYarn();
                  }}
                  className="min-h-[44px] px-3 rounded-xl bg-[#1d1b23]/85 border border-[#f3dfc9]/25 text-xs font-medium text-[#fff4e6] flex items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
                >
                  <CircleDot className="w-3.5 h-3.5 text-[#f08b7d]" />
                  <span>Yarn</span>
                </button>
              </div>

              {(windowFocused || sittingOnBench) ? (
                <button
                  type="button"
                  data-testid="mobile-interact-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onInteract();
                  }}
                  className="min-h-[48px] px-4 rounded-xl bg-[#f3c38d] text-[#221a14] font-semibold text-xs shadow-lg active:scale-95 transition-transform cursor-pointer"
                >
                  {windowFocused ? 'Step Back' : 'Stand Up'}
                </button>
              ) : (
                <div className="flex flex-wrap justify-end gap-1.5">
                  {currentWorld === 'birthday' && birthdayCakeStage === 'lit' && (
                    <button
                      type="button"
                      data-testid="mobile-make-wish-btn"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onMakeWish();
                      }}
                      className="min-h-[48px] px-4 rounded-xl bg-[#f3c38d] text-[#221a14] font-semibold text-xs shadow-lg flex items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Make a wish</span>
                    </button>
                  )}
                  {nearby && !(currentWorld === 'birthday' && birthdayCakeStage === 'lit') && (
                    <button
                      type="button"
                      data-testid="mobile-interact-btn"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onInteract();
                      }}
                      className="min-h-[48px] px-4 rounded-xl bg-[#f3c38d] text-[#221a14] font-semibold text-xs shadow-lg active:scale-95 transition-transform cursor-pointer max-w-[200px] truncate"
                    >
                      {nearby.actionHint}
                    </button>
                  )}
                  {currentWorld === 'birthday' && (
                    <button
                      type="button"
                      data-testid="mobile-fireworks-btn"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onLaunchFireworks();
                      }}
                      className="min-h-[44px] px-3.5 rounded-xl bg-[#221d28]/90 border border-[#f3c38d]/50 text-[#fff4e6] font-medium text-xs shadow-md flex items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#f3c38d]" />
                      <span>Fireworks</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Collapsible Bottom World & Controls Dock */}
        <div className="flex flex-col items-center pointer-events-auto w-full max-w-[min(860px,100%)]">
          <button
            type="button"
            aria-label={hudCollapsed ? 'Show Controls' : 'Hide Controls'}
            onClick={(e) => {
              e.currentTarget.blur();
              toggleHudCollapsed();
            }}
            className="px-3 py-0.5 sm:py-1 rounded-t-lg bg-[#1a1820]/85 border border-b-0 border-[#f2e2cf]/15 text-[11px] text-[#e8ddd0]/80 hover:text-[#fff6eb] flex items-center gap-1 cursor-pointer"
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
              className="flex flex-nowrap items-center justify-between sm:justify-center gap-1 sm:gap-2 px-1.5 sm:px-3 py-1 sm:py-2 rounded-xl bg-[#1a1820]/90 border border-[#f2e2cf]/15 shadow-xl w-full sm:w-auto overflow-x-auto no-scrollbar"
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
                    className={`min-h-[44px] sm:min-h-0 px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-medium whitespace-nowrap shrink-0 flex-1 sm:flex-initial text-center transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#f3c38d] text-[#221a14]'
                        : 'text-[#e8ddd0]/85 hover:bg-[#2a2632] hover:text-[#fff6eb]'
                    }`}
                  >
                    <span className="sm:hidden">
                      {w.order}. {MOBILE_WORLD_SHORT[wId]}
                    </span>
                    <span className="hidden sm:inline">
                      {w.order}. {w.title.replace('The ', '')}
                    </span>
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
              <span
                onClick={handleSecretDateTap}
                className="text-xs tracking-wide text-[#f3c38d] select-none"
              >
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

      {/* Interactive Typed Birthday Wish Prompt */}
      <WishModal
        open={wishModalOpen}
        onClose={() => setWishModalOpen(false)}
        onSubmitWish={onSubmitWish}
      />

      {/* 14/14 Master Treasures Gift Box */}
      <GiftModal
        open={giftModalOpen}
        unwrapped={giftUnwrapped}
        onUnwrap={() => {
          setGiftUnwrapped(true);
          onCelebrateGift();
        }}
        onCelebrate={() => {
          setGiftModalOpen(false);
          onCelebrateGift();
        }}
        onClose={() => setGiftModalOpen(false)}
      />
    </div>
  );
}
