import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyBYOUB2diMi1rL4eyKaDfKVjB4dPCbs95I",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "crypto-iris-477222-u4.firebaseapp.com",
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || "https://crypto-iris-477222-u4-default-rtdb.firebaseio.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "crypto-iris-477222-u4",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "crypto-iris-477222-u4.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "688085618315",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:688085618315:web:b6f9a4b3dad654a07f4e8e",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-TWCE4P75HV"
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const db = getFirestore(app);
export default app;
