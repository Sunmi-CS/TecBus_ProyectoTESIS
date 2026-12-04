import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import {
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  User as FirebaseUser,
  UserCredential,
  AuthError,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { supabase } from '../lib/supabase';

// Único correo administrador autorizado en el sistema
const ALLOWED_ADMIN_EMAIL = 'admin@tecsup.edu.pe';

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL?: string | null;
  role?: string;
  authProvider?: 'supabase' | 'firebase';
  getIdToken?: () => Promise<string>;
}

interface AuthContextType {
  user: AppUser | FirebaseUser | any | null;
  loading: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<UserCredential>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const FIREBASE_ERRORS: Record<string, string> = {
  'auth/user-not-found': 'No existe una cuenta con este correo.',
  'auth/wrong-password': 'Contraseña incorrecta.',
  'auth/invalid-email': 'El correo electrónico no es válido.',
  'auth/invalid-credential': 'Credenciales inválidas. Verifica tu correo y contraseña.',
  'auth/too-many-requests': 'Demasiados intentos. Espera un momento e intenta de nuevo.',
  'auth/user-disabled': 'Esta cuenta ha sido deshabilitada.',
  'auth/network-request-failed': 'Error de red. Verifica tu conexión a internet.',
  'auth/popup-closed-by-user': 'El inicio de sesión con Google fue cancelado.',
  'auth/popup-blocked': 'La ventana emergente de Google fue bloqueada por el navegador.',
  'auth/unauthorized-domain': 'El dominio actual no está autorizado en Firebase Authentication.',
};

export const translateFirebaseError = (error: AuthError | any): string => {
  if (!error) return 'Ocurrió un error inesperado.';
  return FIREBASE_ERRORS[error.code] || error.message || 'Error de autenticación.';
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<AppUser | FirebaseUser | any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const initAuth = async () => {
      // 1. Revisar sesión activa de Supabase Auth
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user && session.user.email?.toLowerCase() === ALLOWED_ADMIN_EMAIL) {
          if (isMounted) {
            setUser({
              uid: session.user.id,
              email: session.user.email,
              displayName: (session.user.user_metadata?.nombre as string) || 'Administrador General',
              photoURL: (session.user.user_metadata?.foto_url as string) || null,
              role: (session.user.user_metadata?.rol as string) || 'administrador',
              authProvider: 'supabase',
              getIdToken: async () => session.access_token,
            });
            localStorage.setItem('tecbus_admin_session', 'true');
            setLoading(false);
          }
          return;
        }
      } catch (e) {
        console.warn('Error al verificar sesión de Supabase:', e);
      }

      // 2. Escuchar Firebase Auth si no hay sesión en Supabase
      const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
        if (!isMounted) return;
        if (firebaseUser) {
          if (firebaseUser.email && firebaseUser.email.toLowerCase() !== ALLOWED_ADMIN_EMAIL) {
            await firebaseSignOut(auth);
            localStorage.removeItem('tecbus_admin_session');
            localStorage.removeItem('tecbus_admin_profile');
            setUser(null);
            setLoading(false);
            return;
          }
          localStorage.setItem('tecbus_admin_session', 'true');
          setUser(firebaseUser);
        } else {
          const { data: { session: sbSess } } = await supabase.auth.getSession();
          if (!sbSess?.user) {
            setUser(null);
          }
        }
        setLoading(false);
      });

      return () => unsubscribe();
    };

    initAuth();

    // 3. Escuchar cambios de autenticación en Supabase
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user && session.user.email?.toLowerCase() === ALLOWED_ADMIN_EMAIL) {
        setUser({
          uid: session.user.id,
          email: session.user.email,
          displayName: (session.user.user_metadata?.nombre as string) || 'Administrador General',
          photoURL: (session.user.user_metadata?.foto_url as string) || null,
          role: (session.user.user_metadata?.rol as string) || 'administrador',
          authProvider: 'supabase',
          getIdToken: async () => session.access_token,
        });
        localStorage.setItem('tecbus_admin_session', 'true');
      } else if (!session && !auth.currentUser) {
        setUser(null);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signInWithEmail = async (email: string, password: string): Promise<void> => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (cleanEmail !== ALLOWED_ADMIN_EMAIL) {
      throw new Error('Acceso restringido. Solo el administrador autorizado puede ingresar.');
    }

    // 1. Intentar Supabase Auth primario
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPassword,
      });

      if (!error && data.user) {
        const sbUser: AppUser = {
          uid: data.user.id,
          email: data.user.email ?? cleanEmail,
          displayName: (data.user.user_metadata?.nombre as string) || 'Administrador General',
          photoURL: (data.user.user_metadata?.foto_url as string) || null,
          role: (data.user.user_metadata?.rol as string) || 'administrador',
          authProvider: 'supabase',
          getIdToken: async () => data.session?.access_token || '',
        };
        localStorage.setItem('tecbus_admin_session', 'true');
        setUser(sbUser);
        return;
      }

      if (error) {
        console.warn('[Supabase Auth Login Falló]:', error.message);
      }
    } catch (sbErr) {
      console.warn('Supabase auth intento sin éxito, probando fallback Firebase:', sbErr);
    }

    // 2. Fallback de transición: Firebase Auth
    await signInWithEmailAndPassword(auth, cleanEmail, cleanPassword);
  };

  const signInWithGoogle = async (): Promise<UserCredential> => {
    return await signInWithPopup(auth, googleProvider);
  };

  const signOut = async (): Promise<void> => {
    localStorage.removeItem('tecbus_admin_session');
    localStorage.removeItem('tecbus_admin_profile');
    await Promise.allSettled([
      supabase.auth.signOut(),
      firebaseSignOut(auth),
    ]);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signInWithEmail, signInWithGoogle, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
};
