import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { RefreshCw, Trash2, X } from 'lucide-react';
import {
  CREATOR_EMAIL,
  deleteCreatorWish,
  fetchCreatorWishes,
  signInCreatorWithGoogle,
  signOutCreator,
  subscribeCreatorAuth,
  type BirthdayWishRecord,
} from '../services/wishService';

interface CreatorWishModalProps {
  open: boolean;
  onClose: () => void;
}

export function CreatorWishModal({ open, onClose }: CreatorWishModalProps) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [wishes, setWishes] = useState<BirthdayWishRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isCreator =
    Boolean(user) && user?.email === CREATOR_EMAIL && Boolean(user?.emailVerified);

  const loadWishes = useCallback(async () => {
    if (!isCreator) return;
    setLoading(true);
    setError(null);
    try {
      const items = await fetchCreatorWishes();
      setWishes(items);
    } catch {
      setError('Could not load wishes right now.');
    } finally {
      setLoading(false);
    }
  }, [isCreator]);

  useEffect(() => {
    const unsub = subscribeCreatorAuth((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (open && authReady && isCreator) {
      void loadWishes();
    }
  }, [open, authReady, isCreator, loadWishes]);

  if (!open) return null;

  const handleSignIn = async () => {
    setError(null);
    try {
      await signInCreatorWithGoogle();
    } catch {
      setError('Sign-in was cancelled or blocked.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteCreatorWish(id);
      setWishes((prev) => prev.filter((w) => w.id !== id));
    } catch {
      setError('Could not remove that wish.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Creator Wish Notes"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#121117]/82 pointer-events-auto p-4 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#1f1c25] border border-[#f3c38d]/30 p-6 sm:p-8 shadow-2xl my-auto">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <p className="text-xs tracking-wide text-[#f3c38d] mb-0.5">
              Private Creator View
            </p>
            <h2 className="font-display text-xl text-[#fff6eb]">
              Sania&apos;s Birthday Wishes
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close creator wishes"
            onClick={onClose}
            className="text-[#e8ddd0]/65 hover:text-[#fff6eb] p-1.5 rounded-lg hover:bg-[#2f2933] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!authReady ? (
          <p className="text-sm text-[#e8ddd0]/75 py-6 text-center">
            Checking session...
          </p>
        ) : !user ? (
          <div className="py-4 text-center">
            <p className="text-sm text-[#e8ddd0]/80 leading-relaxed mb-5">
              Sign in with your Google account ({CREATOR_EMAIL}) to read wishes Sania submitted.
            </p>
            <button
              type="button"
              onClick={handleSignIn}
              className="px-5 py-2.5 rounded-xl bg-[#f3c38d] text-[#221a14] font-medium text-sm hover:bg-[#f7cfa1] cursor-pointer"
            >
              Sign in as Creator
            </button>
          </div>
        ) : !isCreator ? (
          <div className="py-4 text-center">
            <p className="text-sm text-[#e8ddd0]/80 mb-4">
              Signed in as {user.email}. Only {CREATOR_EMAIL} can read saved wishes.
            </p>
            <button
              type="button"
              onClick={() => void signOutCreator()}
              className="px-4 py-2 rounded-xl border border-[#f2dfc8]/20 text-sm text-[#e8ddd0] hover:bg-[#2f2933] cursor-pointer"
            >
              Switch Account
            </button>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between gap-3 mb-4">
              <span className="text-xs text-[#e8ddd0]/65">
                {wishes.length} {wishes.length === 1 ? 'wish' : 'wishes'} saved
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadWishes()}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2a2632] text-xs text-[#fff6eb] hover:bg-[#363140] cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={() => void signOutCreator()}
                  className="px-3 py-1.5 rounded-lg border border-[#f2dfc8]/15 text-xs text-[#e8ddd0]/75 hover:bg-[#2a2632] cursor-pointer"
                >
                  Sign out
                </button>
              </div>
            </div>

            {error && (
              <p className="text-xs text-[#f3a6a6] mb-3">{error}</p>
            )}

            {wishes.length === 0 && !loading ? (
              <p className="text-sm text-[#e8ddd0]/70 py-8 text-center rounded-xl bg-[#18151c] border border-[#f2dfc8]/10">
                No wishes recorded yet. When Sania types a wish at the birthday cake and clicks &ldquo;Make the Wish&rdquo;, it will appear right here.
              </p>
            ) : (
              <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                {wishes.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-xl bg-[#18151c] border border-[#f2dfc8]/15 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm text-[#fff6eb] whitespace-pre-wrap leading-relaxed">
                        &ldquo;{w.wishText}&rdquo;
                      </p>
                      <button
                        type="button"
                        aria-label="Delete wish"
                        onClick={() => void handleDelete(w.id)}
                        className="text-[#e8ddd0]/45 hover:text-[#f3a6a6] p-1 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[11px] text-[#e8ddd0]/55 mt-2 tabular-nums">
                      {new Date(w.createdAtMs).toLocaleString()} &middot; {w.collectedCount}/14 treasures
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
