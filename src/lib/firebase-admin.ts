// IMPORTANT: This file should only be imported by server-side code.
'use server';

import * as admin from 'firebase-admin';

// Check if the app is already initialized to prevent re-initialization
if (!admin.apps.length) {
  try {
    // When running on Firebase App Hosting, the service account is automatically discovered.
    // For local development and preview links, we use the service account file.
    const serviceAccount = JSON.parse(
      process.env.SERVICE_ACCOUNT_KEY || '{}'
    );

    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
  } catch (error: any) {
    console.error('Firebase Admin Initialization Error:', error);
    // Throw a more descriptive error to help with debugging
    throw new Error(
      `Failed to initialize Firebase Admin SDK. Ensure your SERVICE_ACCOUNT_KEY environment variable is set correctly. Original error: ${error.message}`
    );
  }
}

const adminDb = admin.firestore();
const adminAuth = admin.auth();

export { adminDb, adminAuth };
