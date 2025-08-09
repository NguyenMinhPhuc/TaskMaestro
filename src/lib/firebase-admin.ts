
import * as admin from 'firebase-admin';

export const initFirebaseAdmin = () => {
    // Check if already initialized to prevent re-initialization
    if (admin.apps.length) {
        return;
    }

    const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT;

    if (!serviceAccount) {
        throw new Error('The FIREBASE_SERVICE_ACCOUNT environment variable is not set. It is required for server-side authentication.');
    }

    try {
        const parsedServiceAccount = JSON.parse(serviceAccount);
        admin.initializeApp({
            credential: admin.credential.cert(parsedServiceAccount),
        });
    } catch (error: any) {
        throw new Error(`Failed to parse or use FIREBASE_SERVICE_ACCOUNT: ${error.message}`);
    }
};
