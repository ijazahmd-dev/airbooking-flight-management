import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { queryClient } from "@/lib/queryClient";
import { setUnauthorizedHandler } from "@/lib/axios";
import {
  fetchCsrfCookie,
  fetchCurrentUser,
  loginUser,
  logoutUser,
  refreshSessionToken,
  registerUser,
  updateProfile,
} from "../services/authApi";
import { clearAccessToken } from "../services/authTokenStore";
import type {
  LoginPayload,
  RegisterPayload,
  RegisterResponse,
  UpdateProfilePayload,
  User,
} from "../types/auth.types";

interface AuthContextValue {
  user: User | null;
  isInitialized: boolean;
  isAuthenticated: boolean;
  isApproved: boolean;
  isAdmin: boolean;
  login: (payload: LoginPayload) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<RegisterResponse>;
  logout: () => Promise<void>;
  updateMe: (payload: UpdateProfilePayload) => Promise<User>;
  refreshUser: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  const clearSession = useCallback(() => {
    clearAccessToken();
    setUser(null);
    queryClient.clear();
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        await fetchCsrfCookie();
        await refreshSessionToken();
        const me = await fetchCurrentUser();
        if (active) {
          setUser(me);
        }
      } catch {
        if (active) {
          clearAccessToken();
          setUser(null);
        }
      } finally {
        if (active) {
          setIsInitialized(true);
        }
      }
    }

    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload): Promise<User> => {
    const response = await loginUser(payload);
    setUser(response.user);
    return response.user;
  }, []);

  const register = useCallback(
    async (payload: RegisterPayload): Promise<RegisterResponse> => {
      return registerUser(payload);
    },
    [],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await logoutUser();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const updateMe = useCallback(
    async (payload: UpdateProfilePayload): Promise<User> => {
      const updated = await updateProfile(payload);
      setUser(updated);
      return updated;
    },
    [],
  );

  const refreshUser = useCallback(async (): Promise<User | null> => {
    try {
      const me = await fetchCurrentUser();
      setUser(me);
      return me;
    } catch {
      clearSession();
      return null;
    }
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isInitialized,
      isAuthenticated: Boolean(user),
      isApproved: user?.approval_status === "APPROVED",
      isAdmin:
        user?.role === "ADMIN" && user?.approval_status === "APPROVED",
      login,
      register,
      logout,
      updateMe,
      refreshUser,
    }),
    [user, isInitialized, login, register, logout, updateMe, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return ctx;
}

