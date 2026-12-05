import { useEffect, useRef } from 'react';
import { CreatorWishModal } from './components/CreatorWishModal';
import { IntroOverlay } from './components/IntroOverlay';
import { WorldHud } from './components/WorldHud';
import { WorldEngine } from './engine/WorldEngine';
import { submitBirthdayWish } from './services/wishService';
import { useWorldStore } from './state/useWorldStore';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<WorldEngine | null>(null);

  const mode = useWorldStore((s) => s.mode);
  const fadeOpacity = useWorldStore((s) => s.fadeOpacity);
  const loadingProgress = useWorldStore((s) => s.loadingProgress);
  const webglError = useWorldStore((s) => s.webglError);
  const creatorWishesOpen = useWorldStore((s) => s.creatorWishesOpen);
  const setCreatorWishesOpen = useWorldStore((s) => s.setCreatorWishesOpen);
  const setWishModalOpen = useWorldStore((s) => s.setWishModalOpen);

  useEffect(() => {
    const el = canvasMountRef.current;
    if (!el) return;

    try {
      const engine = new WorldEngine(el);
      engineRef.current = engine;
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch {
      // Error state handled inside WorldEngine / store
    }
  }, []);

  const handleSubmitWish = (wishText: string) => {
    setWishModalOpen(false);
    const collectedCount = useWorldStore.getState().collectedIds.length;
    // Save quietly to Firestore without interrupting Sania's birthday moment
    void submitBirthdayWish(wishText, collectedCount).catch(() => {});
    engineRef.current?.makeBirthdayWish();
  };

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#16151c]">
      {/* Dedicated isolated WebGL canvas mount */}
      <div
        ref={canvasMountRef}
        data-testid="world-canvas"
        className="absolute inset-0 w-full h-full"
      />

      {/* WebGL Error / Fallback State */}
      {webglError && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#18161e] p-6">
          <div className="max-w-md rounded-2xl bg-[#221f29] border border-[#f2dfc8]/20 p-8 text-center">
            <h2 className="font-display text-2xl text-[#fff6eb] mb-3">
              Project Cherry
            </h2>
            <p className="text-sm text-[#e8ddd0]/80 leading-relaxed mb-6">
              {webglError} Please try enabling hardware acceleration or opening this world in a modern browser.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-[#f3c38d] text-[#221a14] font-medium text-sm cursor-pointer"
            >
              Reload World
            </button>
          </div>
        </div>
      )}

      {/* Subtle Loading Progress Curtain */}
      {loadingProgress < 100 && !webglError && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#16151c]">
          <p className="font-display text-xl text-[#fff6eb] mb-4">
            Preparing Sania&apos;s little world...
          </p>
          <div className="w-48 h-1.5 rounded-full bg-[#2b2833] overflow-hidden">
            <div
              className="h-full bg-[#f3c38d] transition-all duration-200"
              style={{ width: `${loadingProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* World 1 Intro Screen */}
      {mode === 'title' && loadingProgress >= 100 && !webglError && (
        <IntroOverlay onEnter={() => engineRef.current?.startExperience(false)} />
      )}

      {/* In-World HUD & Modals */}
      <WorldHud
        onSelectWorld={(w) => engineRef.current?.transitionToWorld(w)}
        onInteract={() => engineRef.current?.triggerPrimaryInteraction()}
        onCallCherry={() => engineRef.current?.callCherry()}
        onTossYarn={() => engineRef.current?.tossYarnBall()}
        onMakeWish={() => engineRef.current?.openWishModal()}
        onSubmitWish={handleSubmitWish}
        onCelebrateGift={() => engineRef.current?.celebrateGiftReward()}
        onLaunchFireworks={() => engineRef.current?.launchFireworks()}
        onInspectFace={() => engineRef.current?.inspectSaniaReaction('shocked')}
        onToggleMute={() => engineRef.current?.toggleMute()}
        onVolumeChange={(v) => engineRef.current?.setVolume(v)}
        onRestart={() => engineRef.current?.restartExperience()}
        onJoystickMove={(x, y) => engineRef.current?.setJoystick(x, y)}
      />

      {/* Discreet Creator-Only Wish Viewer (via ?wishes=creator or Ctrl+Shift+M) */}
      <CreatorWishModal
        open={creatorWishesOpen}
        onClose={() => setCreatorWishesOpen(false)}
      />

      {/* Smooth Scene Transition Curtain */}
      {fadeOpacity > 0.01 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-25 pointer-events-none bg-[#141219]"
          style={{ opacity: fadeOpacity }}
        />
      )}
    </main>
  );
}
