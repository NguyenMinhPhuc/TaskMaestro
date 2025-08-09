
import * as admin from 'firebase-admin';
import * as fs from 'fs';
import * as path from 'path';

export const initFirebaseAdmin = () => {
    // Check if already initialized to prevent re-initialization
    if (admin.apps.length) {
        return;
    }

    const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;

    if (!serviceAccountPath) {
        throw new Error('The FIREBASE_SERVICE_ACCOUNT_PATH environment variable is not set. Please point it to your service account JSON file.');
    }

    try {
        const resolvedPath = path.resolve(process.cwd(), serviceAccountPath);
        if (!fs.existsSync(resolvedPath)) {
            throw new Error(`Service account file not found at path: ${resolvedPath}. Make sure the path in FIREBASE_SERVICE_ACCOUNT_PATH is correct.`);
        }

        const serviceAccount = JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));

        if (!serviceAccount.project_id || !serviceAccount.private_key) {
            throw new Error('The service account file is missing required fields like "project_id" or "private_key". Please ensure you have a valid service account JSON file.');
        }
        
        admin.initializeApp({
            credential: admin.credential.cert(serviceAccount),
        });

    } catch (error: any) {
        // Add more context to the error message to help with debugging.
        throw new Error(`Failed to initialize Firebase Admin SDK. Please check the service account file and path. Original error: ${error.message}`);
    }
};
