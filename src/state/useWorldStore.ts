import { create } from 'zustand';
import type {
  AppMode,
  BirthdayCakeStage,
  CherryBehavior,
  InteractableInfo,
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

  nearbyInteractable: InteractableInfo | null;
  activeNote: StoryNote | null;

  birthdayCakeStage: BirthdayCakeStage;
  birthdayLetterOpen: boolean;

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

  setNearbyInteractable: (item: InteractableInfo | null) => void;
  showNote: (note: StoryNote | null) => void;

  setBirthdayCakeStage: (stage: BirthdayCakeStage) => void;
  setBirthdayLetterOpen: (open: boolean) => void;

  toggleMuted: () => void;
  setVolume: (volume: number) => void;
  toggleHudCollapsed: () => void;
  setWindowFocused: (focused: boolean) => void;
  setSittingOnBench: (sitting: boolean) => void;
  resetExperience: () => void;
}

export const useWorldStore = create<WorldStoreState>((set) => ({
  mode: 'title',
  currentWorld: 'bedroom',
  transitioning: false,
  fadeOpacity: 0,
  loadingProgress: 0,
  webglError: null,

  cherryBehavior: 'sleeping',
  cherryCuddles: 0,

  nearbyInteractable: null,
  activeNote: null,

  birthdayCakeStage: 'unlit',
  birthdayLetterOpen: false,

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
    }),
  setTransitionState: (transitioning, fadeOpacity) => set({ transitioning, fadeOpacity }),
  setLoadingProgress: (loadingProgress) => set({ loadingProgress }),
  setWebglError: (webglError) => set({ webglError }),

  setCherryBehavior: (cherryBehavior) => set({ cherryBehavior }),
  incrementCherryCuddles: () => set((s) => ({ cherryCuddles: s.cherryCuddles + 1 })),

  setNearbyInteractable: (nearbyInteractable) => set({ nearbyInteractable }),
  showNote: (activeNote) => set({ activeNote }),

  setBirthdayCakeStage: (birthdayCakeStage) => set({ birthdayCakeStage }),
  setBirthdayLetterOpen: (birthdayLetterOpen) => set({ birthdayLetterOpen }),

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
      nearbyInteractable: null,
      activeNote: null,
      birthdayCakeStage: 'unlit',
      birthdayLetterOpen: false,
      windowFocused: false,
      sittingOnBench: false,
      hudCollapsed: false,
    }),
}));
