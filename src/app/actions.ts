
"use server";

import { suggestDueDate as suggestDueDateFlow } from "@/ai/flows/suggest-due-date";
import * as admin from 'firebase-admin';
import { demoUsers, initialGroups } from '@/lib/data';

// A function to initialize Firebase Admin SDK if not already done.
const initializeFirebaseAdmin = () => {
    if (!admin.apps.length) {
        try {
            // Check if the environment is Firebase Hosting, which automatically sets credentials
            if (process.env.FIREBASE_CONFIG) {
                 admin.initializeApp();
            } else {
                // For local development, you might need to specify credentials manually
                // but for this project, we'll rely on the project ID.
                 admin.initializeApp({
                    projectId: process.env.FIREBASE_PROJECT_ID || 'taskmaestro-zgqm5',
                });
            }
        } catch (error) {
            console.error('Firebase admin initialization error', error);
        }
    }
}


// --- Data Seeding Action ---
// This action is designed to be run once to populate the database.
export async function seedInitialData() {
  initializeFirebaseAdmin();
  const auth = admin.auth();
  const db = admin.firestore();
  
  const usersCollection = db.collection('users');
  const groupsCollection = db.collection('groups');

  const usersSnapshot = await usersCollection.limit(1).get();
  // Simple check to see if data might already exist.
  if (!usersSnapshot.empty) {
    throw new Error("Dữ liệu có vẻ đã tồn tại. Không cần tạo lại.");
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
      // If the user already exists in Auth, we can still try to set the Firestore doc.
      if (error.code === 'auth/email-already-exists' || error.code === 'auth/uid-already-exists') {
        console.log(`User ${user.email} already exists, skipping auth creation.`);
        const userDocRef = usersCollection.doc(user.id);
        const { password, ...userData } = user;
        batch.set(userDocRef, { ...userData, email: user.email }, { merge: true });
      } else {
        // For other errors, we should stop and report.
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
