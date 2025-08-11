// IMPORTANT: This file should only be imported by server-side code.
'use server';

import * as admin from 'firebase-admin';
import serviceAccount from '@/../serviceAccountKey.json';

// Check if the app is already initialized to prevent re-initialization
if (!admin.apps.length) {
  try {
    // Cast the imported JSON object to the type expected by the credential method
    const serviceAccountParams = {
      projectId: serviceAccount.project_id,
      clientEmail: serviceAccount.client_email,
      privateKey: serviceAccount.private_key,
    };

    admin.initializeApp({
      credential: admin.credential.cert(serviceAccountParams),
    });
  } catch (error: any) {
    console.error('Firebase Admin Initialization Error:', error);
    // Throw a more descriptive error to help with debugging
    throw new Error(
      `Failed to initialize Firebase Admin SDK. Ensure your serviceAccountKey.json file is valid. Original error: ${error.message}`
    );
  }
}

const adminDb = admin.firestore();
const adminAuth = admin.auth();

export { adminDb, adminAuth };
