import { create } from 'zustand';
import type {
  AppMode,
  BirthdayCakeStage,
  CherryBehavior,
  InteractableInfo,
  SaniaExpression,
  StoryNote,
  WorldId,
} from '../types/world';

interface WorldStoreState {
  mode: AppMode;
  currentWorld: WorldId;
  transitioning: boolean;
  fadeOpacity: number;
  loadingProgress: number;
  webglError: string | null;

  cherryBehavior: CherryBehavior;
  cherryCuddles: number;
  cherryPartyHat: boolean;

  saniaExpression: SaniaExpression;
  collectedIds: string[];
  scorePoints: number;
  fireworksActive: boolean;

  nearbyInteractable: InteractableInfo | null;
  activeNote: StoryNote | null;

  birthdayCakeStage: BirthdayCakeStage;
  birthdayLetterOpen: boolean;
  wishModalOpen: boolean;
  giftModalOpen: boolean;
  giftUnlocked: boolean;
  giftUnwrapped: boolean;
  creatorWishesOpen: boolean;

  muted: boolean;
  volume: number;
  hudCollapsed: boolean;
  windowFocused: boolean;
  sittingOnBench: boolean;

  setMode: (mode: AppMode) => void;
  setCurrentWorld: (world: WorldId) => void;
  setTransitionState: (transitioning: boolean, fadeOpacity: number) => void;
  setLoadingProgress: (progress: number) => void;
  setWebglError: (err: string | null) => void;

  setCherryBehavior: (behavior: CherryBehavior) => void;
  incrementCherryCuddles: () => void;
  setCherryPartyHat: (hasHat: boolean) => void;

  setSaniaExpression: (expr: SaniaExpression) => void;
  addCollectedIds: (ids: string[], pointsPerItem?: number) => void;
  addScorePoints: (pts: number) => void;
  setFireworksActive: (active: boolean) => void;

  setNearbyInteractable: (item: InteractableInfo | null) => void;
  showNote: (note: StoryNote | null) => void;

  setBirthdayCakeStage: (stage: BirthdayCakeStage) => void;
  setBirthdayLetterOpen: (open: boolean) => void;
  setWishModalOpen: (open: boolean) => void;
  setGiftModalOpen: (open: boolean) => void;
  setGiftUnlocked: (unlocked: boolean) => void;
  setGiftUnwrapped: (unwrapped: boolean) => void;
  setCreatorWishesOpen: (open: boolean) => void;

  toggleMuted: () => void;
  setVolume: (volume: number) => void;
  toggleHudCollapsed: () => void;
  setWindowFocused: (focused: boolean) => void;
  setSittingOnBench: (sitting: boolean) => void;
  resetExperience: () => void;
}

const initialCreatorParam =
  typeof window !== 'undefined' &&
  (new URLSearchParams(window.location.search).get('wishes') === 'creator' ||
    window.location.hash === '#creator-wishes');

export const useWorldStore = create<WorldStoreState>((set) => ({
  mode: 'title',
  currentWorld: 'bedroom',
  transitioning: false,
  fadeOpacity: 0,
  loadingProgress: 0,
  webglError: null,

  cherryBehavior: 'sleeping',
  cherryCuddles: 0,
  cherryPartyHat: false,

  saniaExpression: 'calm',
  collectedIds: [],
  scorePoints: 0,
  fireworksActive: false,

  nearbyInteractable: null,
  activeNote: null,

  birthdayCakeStage: 'unlit',
  birthdayLetterOpen: false,
  wishModalOpen: false,
  giftModalOpen: false,
  giftUnlocked: false,
  giftUnwrapped: false,
  creatorWishesOpen: initialCreatorParam,

  muted: false,
  volume: 0.65,
  hudCollapsed: false,
  windowFocused: false,
  sittingOnBench: false,

  setMode: (mode) => set({ mode }),
  setCurrentWorld: (currentWorld) =>
    set({
      currentWorld,
      nearbyInteractable: null,
      activeNote: null,
      windowFocused: false,
      sittingOnBench: false,
      fireworksActive: false,
      wishModalOpen: false,
    }),
  setTransitionState: (transitioning, fadeOpacity) => set({ transitioning, fadeOpacity }),
  setLoadingProgress: (loadingProgress) => set({ loadingProgress }),
  setWebglError: (webglError) => set({ webglError }),

  setCherryBehavior: (cherryBehavior) => set({ cherryBehavior }),
  incrementCherryCuddles: () => set((s) => ({ cherryCuddles: s.cherryCuddles + 1 })),
  setCherryPartyHat: (cherryPartyHat) => set({ cherryPartyHat }),

  setSaniaExpression: (saniaExpression) => set({ saniaExpression }),
  addCollectedIds: (ids, pointsPerItem = 25) =>
    set((s) => {
      const existing = new Set(s.collectedIds);
      let added = 0;
      for (const id of ids) {
        if (!existing.has(id)) {
          existing.add(id);
          added++;
        }
      }
      if (added === 0) return s;
      return {
        collectedIds: Array.from(existing),
        scorePoints: s.scorePoints + added * pointsPerItem,
      };
    }),
  addScorePoints: (pts) => set((s) => ({ scorePoints: s.scorePoints + pts })),
  setFireworksActive: (fireworksActive) => set({ fireworksActive }),

  setNearbyInteractable: (nearbyInteractable) => set({ nearbyInteractable }),
  showNote: (activeNote) => set({ activeNote }),

  setBirthdayCakeStage: (birthdayCakeStage) => set({ birthdayCakeStage }),
  setBirthdayLetterOpen: (birthdayLetterOpen) => set({ birthdayLetterOpen }),
  setWishModalOpen: (wishModalOpen) => set({ wishModalOpen }),
  setGiftModalOpen: (giftModalOpen) => set({ giftModalOpen }),
  setGiftUnlocked: (giftUnlocked) => set({ giftUnlocked }),
  setGiftUnwrapped: (giftUnwrapped) => set({ giftUnwrapped }),
  setCreatorWishesOpen: (creatorWishesOpen) => set({ creatorWishesOpen }),

  toggleMuted: () => set((s) => ({ muted: !s.muted })),
  setVolume: (volume) => set({ volume: Math.max(0, Math.min(1, volume)) }),
  toggleHudCollapsed: () => set((s) => ({ hudCollapsed: !s.hudCollapsed })),
  setWindowFocused: (windowFocused) => set({ windowFocused }),
  setSittingOnBench: (sittingOnBench) => set({ sittingOnBench }),
  resetExperience: () =>
    set({
      mode: 'title',
      currentWorld: 'bedroom',
      transitioning: false,
      fadeOpacity: 0,
      cherryBehavior: 'sleeping',
      cherryCuddles: 0,
      cherryPartyHat: false,
      saniaExpression: 'calm',
      collectedIds: [],
      scorePoints: 0,
      fireworksActive: false,
      nearbyInteractable: null,
      activeNote: null,
      birthdayCakeStage: 'unlit',
      birthdayLetterOpen: false,
      wishModalOpen: false,
      giftModalOpen: false,
      giftUnlocked: false,
      giftUnwrapped: false,
      windowFocused: false,
      sittingOnBench: false,
      hudCollapsed: false,
    }),
}));
