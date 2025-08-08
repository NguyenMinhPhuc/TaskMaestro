
import { initializeApp, getApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  projectId: "taskmaestro-zgqm5",
  appId: "1:76409150220:web:f4e45ea12231ba8fc80729",
  storageBucket: "taskmaestro-zgqm5.firebasestorage.app",
  apiKey: "AIzaSyALk5EdhO229ttyQ6ixa3Qv743F0AsN1y0",
  authDomain: "taskmaestro-zgqm5.firebaseapp.com",
  messagingSenderId: "76409150220",
};

// Initialize Firebase
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };
