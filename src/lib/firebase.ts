
import { initializeApp, getApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Validate that all required environment variables are set.
const missingConfig: string[] = [];
Object.entries(firebaseConfig).forEach(([key, value]) => {
    if(!value) {
        missingConfig.push(key);
    }
});

if (missingConfig.length > 0) {
  // During development, it's possible for these to be undefined for a moment.
  // We'll log a warning but not throw an error, as this could be a transient state.
  if(process.env.NODE_ENV === 'development'){
      console.warn(`Missing Firebase config keys: ${missingConfig.join(', ')}. Please check your .env file. This may cause issues if not resolved.`);
  } else {
      throw new Error(`Missing Firebase config: ${missingConfig.join(', ')}. Please check your environment variables.`);
  }
}


// Initialize Firebase
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };
