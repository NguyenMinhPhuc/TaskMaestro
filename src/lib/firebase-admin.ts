
import * as admin from 'firebase-admin';

export const initFirebaseAdmin = () => {
    // Check if already initialized to prevent re-initialization
    if (admin.apps.length) {
        return;
    }

    const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;

    if (!serviceAccount || serviceAccount === 'PASTE_YOUR_FIREBASE_SERVICE_ACCOUNT_JSON_HERE') {
        throw new Error('The FIREBASE_SERVICE_ACCOUNT environment variable is not set correctly. Please check your .env file.');
    }

    try {
        // Firebase service account JSON must be parsed from a string.
        const parsedServiceAccount = JSON.parse(serviceAccount);
        admin.initializeApp({
            credential: admin.credential.cert(parsedServiceAccount),
        });
    } catch (error: any) {
        // Add more context to the error message to help with debugging.
        throw new Error(`Failed to parse FIREBASE_SERVICE_ACCOUNT. Make sure it's a valid, single-line JSON string in your .env file. Original error: ${error.message}`);
    }
};
