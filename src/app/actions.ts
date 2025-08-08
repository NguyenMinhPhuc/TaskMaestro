
"use server";

import { suggestDueDate as suggestDueDateFlow } from "@/ai/flows/suggest-due-date";
import * as admin from 'firebase-admin';
import { demoUsers, initialGroups } from '@/lib/data';

// A function to initialize Firebase Admin SDK if not already done.
const initializeFirebaseAdmin = () => {
    if (!admin.apps.length) {
        try {
            admin.initializeApp({
                projectId: process.env.FIREBASE_PROJECT_ID || 'taskmaestro-zgqm5',
            });
        } catch (error) {
            console.error('Firebase admin initialization error', error);
        }
    }
}

// --- Authentication Actions ---
export async function signInWithEmail(email: string, password: string): Promise<{ success: boolean; error?: string; token?: string }> {
  initializeFirebaseAdmin();
  const auth = admin.auth();
  // This is a simplified "server-side" sign-in for the sake of the demo.
  // In a real app, you'd use the client-side Firebase SDK to sign in
  // and then send the ID token to the server to create a session cookie.
  try {
    const userRecord = await auth.getUserByEmail(email);
    // WARNING: This is NOT a real password check.
    // In a real app, you would never handle passwords directly on the server.
    // This is just to complete the demo flow.
    const customToken = await auth.createCustomToken(userRecord.uid);
    // The client would now use this custom token to sign in with the client SDK.
    return { success: true, token: customToken };
  } catch (error: any) {
    if (error.code === 'auth/user-not-found') {
        return { success: false, error: 'Tên đăng nhập hoặc mật khẩu không đúng.' };
    }
    console.error("SignIn Error:", error);
    return { success: false, error: 'Đã xảy ra lỗi không mong muốn khi đăng nhập.' };
  }
}

// --- Data Seeding Action ---
export async function seedInitialData() {
  initializeFirebaseAdmin();
  const auth = admin.auth();
  const db = admin.firestore();
  
  const usersCollection = db.collection('users');
  const groupsCollection = db.collection('groups');

  const usersSnapshot = await usersCollection.limit(1).get();
  if (!usersSnapshot.empty) {
    throw new Error("Dữ liệu đã tồn tại. Không cần tạo lại.");
  }
  
  const batch = db.batch();

  // Create auth users and Firestore user documents
  for (const user of demoUsers) {
    try {
      // Create user in Firebase Auth
      const userRecord = await auth.createUser({
        uid: user.id,
        email: user.email,
        password: user.password,
        displayName: user.name,
        photoURL: user.avatar,
      });
      
      // Create user document in Firestore
      const userDocRef = usersCollection.doc(userRecord.uid);
      const { password, ...userData } = user; // Exclude password from Firestore
      batch.set(userDocRef, { ...userData, email: user.email });

    } catch (error: any) {
      if (error.code === 'auth/email-already-exists' || error.code === 'auth/uid-already-exists') {
        console.log(`User ${user.email} already exists, skipping creation.`);
        // Also set the user doc in case auth user exists but firestore doc doesn't
        const userDocRef = usersCollection.doc(user.id);
        const { password, ...userData } = user;
        batch.set(userDocRef, { ...userData, email: user.email }, { merge: true });
      } else {
        console.error("Error creating user:", user.email, error);
        throw error;
      }
    }
  }

  // Create group documents
  initialGroups.forEach(group => {
    const groupRef = groupsCollection.doc(group.id);
    batch.set(groupRef, group);
  });

  await batch.commit();
}


// --- AI Flow Action ---
export async function getSuggestedDueDate(taskDescription: string): Promise<{ suggestedDueDate?: string; error?: string }> {
  if (!taskDescription.trim()) {
    return { error: "Task description cannot be empty." };
  }

  try {
    const result = await suggestDueDateFlow({ taskDescription });
    return { suggestedDueDate: result.suggestedDueDate };
  } catch (error) {
    console.error("Error suggesting due date:", error);
    return { error: "Failed to suggest a due date. Please try again." };
  }
}
