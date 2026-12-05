import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { generateWishId, sanitizeWishText } from '../engine/wishes';

export const CREATOR_EMAIL = 'praneethjagannathan430@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface BirthdayWishRecord {
  id: string;
  wishText: string;
  worldId: string;
  collectedCount: number;
  createdAtMs: number;
}

export async function submitBirthdayWish(
  rawWishText: string,
  collectedCount: number,
): Promise<void> {
  const wishText = sanitizeWishText(rawWishText);
  if (!wishText) return;

  const wishId = generateWishId();
  const safeCollected = Math.max(0, Math.min(14, Math.floor(collectedCount)));
  const path = `wishes/${wishId}`;

  try {
    await setDoc(doc(db, 'wishes', wishId), {
      wishText,
      worldId: 'birthday',
      collectedCount: safeCollected,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchCreatorWishes(): Promise<BirthdayWishRecord[]> {
  const user = auth.currentUser;
  if (!user || user.email !== CREATOR_EMAIL || !user.emailVerified) {
    return [];
  }

  const path = 'wishes';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as {
        wishText?: unknown;
        worldId?: unknown;
        collectedCount?: unknown;
        createdAt?: Timestamp;
      };
      const ts = data.createdAt;
      const createdAtMs =
        ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now();
      return {
        id: d.id,
        wishText: typeof data.wishText === 'string' ? data.wishText : '',
        worldId: typeof data.worldId === 'string' ? data.worldId : 'birthday',
        collectedCount:
          typeof data.collectedCount === 'number' ? data.collectedCount : 0,
        createdAtMs,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteCreatorWish(wishId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.email !== CREATOR_EMAIL || !user.emailVerified) {
    return;
  }
  const path = `wishes/${wishId}`;
  try {
    await deleteDoc(doc(db, 'wishes', wishId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function signInCreatorWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutCreator(): Promise<void> {
  await signOut(auth);
}

export function subscribeCreatorAuth(
  callback: (user: User | null) => void,
): () => void {
  return onAuthStateChanged(auth, callback);
}
