/** Web fallback. expo-secure-store has no web version, so this uses localStorage. For development only. */
export const secureStorage = {
  getItem: async (key: string) => localStorage.getItem(key),
  setItem: async (key: string, value: string) => localStorage.setItem(key, value),
  removeItem: async (key: string) => localStorage.removeItem(key),
};
