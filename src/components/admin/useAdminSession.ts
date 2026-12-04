"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth, isFirebaseConfigured } from "@/lib/firebase";

/**
 * Sesi admin (alur Fase 0, tidak berubah): wajib Firebase Auth, tanpa fallback lokal.
 * Token Firebase ID dipakai sebagai `Authorization: Bearer <token>` ke API admin.
 */
export function useAdminSession() {
  const router = useRouter();
  const [authLoading, setAuthLoading] = useState(true);
  const [adminEmail, setAdminEmail] = useState("");

  useEffect(() => {
    if (isFirebaseConfigured() && auth) {
      const unsubscribe = onAuthStateChanged(auth, (user) => {
        if (user) {
          setAdminEmail(user.email || "");
          setAuthLoading(false);
        } else {
          setAuthLoading(false);
          router.push("/admin/login");
        }
      });
      return () => unsubscribe();
    }
    // Firebase client tidak terkonfigurasi: tidak ada cara sah untuk masuk
    setAuthLoading(false);
    router.push("/admin/login");
  }, [router]);

  const getAuthToken = useCallback(async (): Promise<string | null> => {
    if (!auth?.currentUser) return null;
    try {
      return await auth.currentUser.getIdToken();
    } catch {
      return null;
    }
  }, []);

  const forceSignOut = useCallback(async () => {
    if (auth) await signOut(auth);
    router.push("/admin/login");
  }, [router]);

  return { authLoading, adminEmail, getAuthToken, forceSignOut };
}
