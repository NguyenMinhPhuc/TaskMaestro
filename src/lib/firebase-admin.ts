
import * as admin from 'firebase-admin';

export const initFirebaseAdmin = () => {
    if (admin.apps.length > 0) {
        return;
    }

    try {
        if (process.env.FIREBASE_APP_HOSTING_SERVICE_ACCOUNT) {
             // Production environment (App Hosting)
             admin.initializeApp({
                credential: admin.credential.applicationDefault(),
             });
        } else {
            // Local development environment
            const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
            if (!serviceAccountPath) {
                throw new Error('FIREBASE_SERVICE_ACCOUNT_PATH environment variable not set. Required for local development.');
            }
            const serviceAccount = JSON.parse(require('fs').readFileSync(serviceAccountPath, 'utf8'));
            admin.initializeApp({
                credential: admin.credential.cert(serviceAccount)
            });
        }
    } catch (error: any) {
        // Add more context to the error message to help with debugging.
        throw new Error(`Failed to initialize Firebase Admin SDK. Please check the service account file and path. Original error: ${error.message}`);
    }
};
