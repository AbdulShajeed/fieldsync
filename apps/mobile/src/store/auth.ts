import * as SecureStore from "expo-secure-store";
import { create } from "zustand";
import { api, configureApi } from "@/lib/api";
import type { User } from "@/lib/types";

const TOKEN_KEY = "fieldsync.token";
const USER_KEY = "fieldsync.user";

interface AuthState {
  token: string | null;
  user: User | null;
  /** False until the saved session has been read from secure storage. */
  ready: boolean;
  restore: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

let signingOut = false;
const signOutListeners = new Set<() => Promise<void> | void>();

/** Lets other modules (local database, sockets) clean up on sign out. */
export function onSignOut(listener: () => Promise<void> | void) {
  signOutListeners.add(listener);
  return () => signOutListeners.delete(listener);
}

export const useAuth = create<AuthState>((set, get) => ({
  token: null,
  user: null,
  ready: false,

  restore: async () => {
    const [token, userJson] = await Promise.all([
      SecureStore.getItemAsync(TOKEN_KEY),
      SecureStore.getItemAsync(USER_KEY),
    ]);
    const user = userJson ? (JSON.parse(userJson) as User) : null;
    set({ token: token && user ? token : null, user: token ? user : null, ready: true });
  },

  signIn: async (email, password) => {
    const res = await api<{ token: string; user: User }>("/auth/login", {
      method: "POST",
      body: { email, password },
    });
    await Promise.all([
      SecureStore.setItemAsync(TOKEN_KEY, res.token),
      SecureStore.setItemAsync(USER_KEY, JSON.stringify(res.user)),
    ]);
    set({ token: res.token, user: res.user });
  },

  signOut: async () => {
    // Listeners may call the API, and a 401 there would call signOut again.
    if (!get().token || signingOut) return;
    signingOut = true;
    try {
      for (const listener of signOutListeners) await Promise.resolve(listener()).catch(() => undefined);
      await Promise.all([SecureStore.deleteItemAsync(TOKEN_KEY), SecureStore.deleteItemAsync(USER_KEY)]);
      set({ token: null, user: null });
    } finally {
      signingOut = false;
    }
  },
}));

configureApi({
  getToken: () => useAuth.getState().token,
  onUnauthorized: () => void useAuth.getState().signOut(),
});
