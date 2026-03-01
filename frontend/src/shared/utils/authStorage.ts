import type { AuthTokens, User } from '../../entities/types';

const TOKENS_KEY = 'familytree.tokens';
const USER_KEY = 'familytree.user';

export const authStorage = {
  getTokens(): AuthTokens | null {
    const raw = localStorage.getItem(TOKENS_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthTokens;
    } catch {
      localStorage.removeItem(TOKENS_KEY);
      return null;
    }
  },
  setTokens(tokens: AuthTokens): void {
    localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens));
  },
  clearTokens(): void {
    localStorage.removeItem(TOKENS_KEY);
  },
  getUser(): User | null {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      localStorage.removeItem(USER_KEY);
      return null;
    }
  },
  setUser(user: User): void {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clearUser(): void {
    localStorage.removeItem(USER_KEY);
  },
  clearAll(): void {
    this.clearTokens();
    this.clearUser();
  }
};
