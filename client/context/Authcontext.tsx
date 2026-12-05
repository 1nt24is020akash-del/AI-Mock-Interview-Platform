"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import axiosInstance from "@/lib/axios";
import {
  clearAuth,
  getStoredUser,
  getToken,
  setStoredUser,
  setToken,
  StoredUser,
  UserRole,
} from "@/lib/auth";

export interface RegisterResult {
  requiresVerification?: boolean;
  email?: string;
  devVerificationCode?: string;
  devVerificationToken?: string;
  message?: string;
}

interface AuthContextValue {
  user: StoredUser | null;
  token: string | null;
  isLoading: boolean;
  isLoggedIn: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    name: string,
    email: string,
    password: string,
    role?: UserRole
  ) => Promise<RegisterResult>;
  verifyEmail: (payload: { email?: string; code?: string; token?: string }) => Promise<void>;
  resendVerification: (email: string) => Promise<{ devVerificationCode?: string }>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  hasRole: (...roles: UserRole[]) => boolean;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  const [user, setUser] = useState<StoredUser | null>(null);
  const [token, setTokenState] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const storedToken = getToken();
    const storedUser = getStoredUser();

    if (storedToken && storedUser) {
      setTokenState(storedToken);
      setUser(storedUser);
    }

    setIsLoading(false);
  }, []);

  const applyAuthenticatedSession = useCallback(
    (newToken: string, newUser: StoredUser) => {
      setToken(newToken);
      setStoredUser(newUser);
      setTokenState(newToken);
      setUser(newUser);
    },
    []
  );

  const login = useCallback(
    async (email: string, password: string) => {
      setIsLoading(true);
      try {
        const { data } = await axiosInstance.post("/api/auth/login", {
          email,
          password,
        });

        applyAuthenticatedSession(data.token, data.user);

        const target =
          data.user?.role === "admin"
            ? "/admin"
            : data.user?.role === "mentor"
              ? "/mentor"
              : "/dashboard";

        if (typeof window !== "undefined") {
          window.location.href = target;
        } else {
          router.push(target);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [applyAuthenticatedSession, router]
  );

  const register = useCallback(
    async (
      name: string,
      email: string,
      password: string,
      role: UserRole = "student"
    ): Promise<RegisterResult> => {
      setIsLoading(true);
      try {
        const { data } = await axiosInstance.post("/api/auth/register", {
          name,
          email,
          password,
          role,
        });

        if (data.requiresVerification) {
          return {
            requiresVerification: true,
            email: data.email,
            devVerificationCode: data.devVerificationCode,
            devVerificationToken: data.devVerificationToken,
            message: data.message,
          };
        }

        if (data.token && data.user) {
          applyAuthenticatedSession(data.token, data.user);
          if (typeof window !== "undefined") {
            window.location.href = "/dashboard";
          } else {
            router.push("/dashboard");
          }
        }
        return {};
      } finally {
        setIsLoading(false);
      }
    },
    [applyAuthenticatedSession, router]
  );

  const verifyEmail = useCallback(
    async (payload: { email?: string; code?: string; token?: string }) => {
      setIsLoading(true);
      try {
        const { data } = await axiosInstance.post("/api/auth/verify-email", payload);
        if (data.token && data.user) {
          applyAuthenticatedSession(data.token, data.user);
          const target =
            data.user?.role === "admin"
              ? "/admin"
              : data.user?.role === "mentor"
                ? "/mentor"
                : "/dashboard";
          if (typeof window !== "undefined") {
            window.location.href = target;
          } else {
            router.push(target);
          }
        }
      } finally {
        setIsLoading(false);
      }
    },
    [applyAuthenticatedSession, router]
  );

  const resendVerification = useCallback(async (email: string) => {
    const { data } = await axiosInstance.post("/api/auth/resend-verification", {
      email,
    });
    return { devVerificationCode: data.devVerificationCode };
  }, []);

  const logout = useCallback(() => {
    axiosInstance.post("/api/auth/logout").catch(() => {});
    clearAuth();
    setTokenState(null);
    setUser(null);
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    } else {
      router.push("/login");
    }
  }, [router]);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await axiosInstance.get("/api/auth/me");
      setStoredUser(data.user);
      setUser(data.user);
    } catch {
      logout();
    }
  }, [logout]);

  const hasRole = useCallback(
    (...roles: UserRole[]) => {
      const currentRole = (user?.role || "student") as UserRole;
      return roles.includes(currentRole);
    },
    [user]
  );

  const hasPermission = useCallback(
    (permission: string) => {
      if (user?.role === "admin") return true;
      return Array.isArray(user?.permissions) && user.permissions.includes(permission);
    },
    [user]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isLoading,
      isLoggedIn: !!token && !!user,
      login,
      register,
      verifyEmail,
      resendVerification,
      logout,
      refreshUser,
      hasRole,
      hasPermission,
    }),
    [
      user,
      token,
      isLoading,
      login,
      register,
      verifyEmail,
      resendVerification,
      logout,
      refreshUser,
      hasRole,
      hasPermission,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export { AuthContext };
