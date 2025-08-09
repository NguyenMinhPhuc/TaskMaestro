
"use server";

import { config } from 'dotenv';
config();

import * as admin from 'firebase-admin';
import { getFirestore, Timestamp, arrayUnion, arrayRemove, writeBatch, getDocs, query, where, getDoc, collection, doc } from 'firebase-admin/firestore';
import { initFirebaseAdmin } from "@/lib/firebase-admin";
import type { User, Project, Task, Comment } from "@/lib/types";
import { v4 as uuidv4 } from 'uuid';


// --- User Creation/Deletion Actions ---
export async function createUser(userData: Omit<User, 'id'> & { password?: string }): Promise<{ success: boolean; error?: string }> {
    await initFirebaseAdmin();
    
    if (!userData.password) {
        return { success: false, error: "Mật khẩu là bắt buộc khi tạo người dùng mới." };
    }

    try {
        // 1. Create user in Firebase Auth
        const userRecord = await admin.auth().createUser({
            email: userData.email,
            password: userData.password,
            displayName: userData.name,
            photoURL: userData.avatar,
        });

        // 2. Create user document in Firestore
        const db = getFirestore();
        const userDocRef = doc(db, 'users', userRecord.uid);
        
        // Don't store password in Firestore
        const { password, ...firestoreUserData } = userData;

        await setDoc(userDocRef, {
            ...firestoreUserData,
            id: userRecord.uid // Ensure the ID matches the Auth UID
        });

        // 3. Update project memberships if any
        if (firestoreUserData.projectIds && firestoreUserData.projectIds.length > 0) {
            const batch = db.batch();
            firestoreUserData.projectIds.forEach(projectId => {
                const projectRef = doc(db, 'projects', projectId);
                batch.update(projectRef, { userIds: arrayUnion(userRecord.uid) });
            });
            await batch.commit();
        }

        return { success: true };

    } catch (error: any) {
        console.error("Error creating user:", error);
        // This is an admin SDK error, so we check for a different code.
        if (error.code === 'auth/email-already-exists') {
            return { success: false, error: "Email này đã được sử dụng." };
        }
        return { success: false, error: "Đã xảy ra lỗi khi tạo người dùng." };
    }
}

export async function deleteUserInFirestore(userId: string) {
    await initFirebaseAdmin();
    const db = getFirestore();

    // Firebase Auth does not have a user deletion method in this SDK version
    // that works from the client without admin privileges. This must be handled
    // through a secure backend/cloud function in a real production app.
    // For this app, we will only delete from Firestore and associated data.
    // NOTE: This will NOT delete the user from Firebase Authentication.

    const batch = db.batch();
    const userRef = doc(db, "users", userId);
    batch.delete(userRef);

    const projectsQuery = query(collection(db, "projects"), where("userIds", "array-contains", userId));
    const projectSnapshots = await getDocs(projectsQuery);
    projectSnapshots.forEach(projectDoc => {
        batch.update(projectDoc.ref, { userIds: arrayRemove(userId) });
    });
    
    const tasksToUpdate = query(collection(db, "tasks"), where("assigneeIds", "array-contains", userId));
    const taskSnapshot = await getDocs(tasksToUpdate);
    taskSnapshot.forEach(taskDoc => {
        batch.update(taskDoc.ref, { assigneeIds: arrayRemove(userId) });
    });
    
    await batch.commit();
}


// --- Project Deletion ---
export async function deleteProjectInFirestore(projectId: string) {
    await initFirebaseAdmin();
    const db = getFirestore();
    const batch = db.batch();
    const projectRef = doc(db, "projects", projectId);

    const projectDoc = await getDoc(projectRef);
    if (!projectDoc.exists()) throw new Error("Project not found.");
    const project = projectDoc.data() as Project;

    const tasksQuery = query(collection(db, "tasks"), where("projectId", "==", projectId));
    const tasksSnapshot = await getDocs(tasksQuery);
    if(!tasksSnapshot.empty){
        tasksSnapshot.forEach(taskDoc => {
            batch.delete(taskDoc.ref);
        });
    }

    project.userIds.forEach(userId => {
        const userRef = doc(db, "users", userId);
        batch.update(userRef, { projectIds: arrayRemove(projectId) });
    });

    const managersQuery = query(collection(db, "users"), where("role", "==", "manager"), where("managedProjectIds", "array-contains", projectId));
    const managersSnapshot = await getDocs(managersQuery);
    managersSnapshot.forEach(managerDoc => {
        const managerRef = doc(db, "users", managerDoc.id);
        batch.update(managerRef, { managedProjectIds: arrayRemove(projectId) });
    });
    
    batch.delete(projectRef);

    await batch.commit();
}
