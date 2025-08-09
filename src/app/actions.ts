
"use server";

import * as admin from 'firebase-admin';
import { getFirestore, Timestamp, arrayUnion, arrayRemove, writeBatch, getDocs, query, where, getDoc, collection, doc, runTransaction } from 'firebase-admin/firestore';
import { v4 as uuidv4 } from 'uuid';

// --- Firebase Admin Initialization ---
// Moved directly into actions.ts to ensure it's only run on the server.
if (!admin.apps.length) {
    try {
        // When running on Firebase App Hosting, the service account credentials
        // are automatically available in the environment.
        if (process.env.FIREBASE_APP_HOSTING_SERVICE_ACCOUNT) {
             admin.initializeApp({
                credential: admin.credential.applicationDefault(),
             });
        } else {
            // For local development, use the service account file.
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
        console.error("Firebase Admin Initialization Error:", error);
        // Throw a more specific error to help with debugging.
        throw new Error(`Failed to initialize Firebase Admin SDK: ${error.message}`);
    }
}


// --- User Actions ---
export async function createUser(userData: Omit<User, 'id'> & { password?: string }): Promise<{ success: boolean; error?: string }> {
    if (!userData.password) {
        return { success: false, error: "Mật khẩu là bắt buộc khi tạo người dùng mới." };
    }

    try {
        const userRecord = await admin.auth().createUser({
            email: userData.email,
            password: userData.password,
            displayName: userData.name,
            photoURL: userData.avatar,
        });

        const db = getFirestore();
        const userDocRef = doc(db, 'users', userRecord.uid);
        
        const { password, ...firestoreUserData } = userData;

        await userDocRef.set({
            ...firestoreUserData,
            id: userRecord.uid 
        });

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
        if (error.code === 'auth/email-already-exists') {
            return { success: false, error: "Email này đã được sử dụng." };
        }
        return { success: false, error: "Đã xảy ra lỗi khi tạo người dùng." };
    }
}

export async function editUserInFirestore(userId: string, userData: Partial<Omit<User, 'id'>>) {
    const db = getFirestore();
    const userDocRef = doc(db, "users", userId);
    const originalUserDoc = await userDocRef.get();
    if (!originalUserDoc.exists()) {
        throw new Error("User not found.");
    }
    const originalUser = originalUserDoc.data() as User;

    const batch = db.batch();

    batch.update(userDocRef, userData);

    const originalProjectIds = new Set(originalUser.projectIds || []);
    const newProjectIds = new Set(userData.projectIds || []);
    const allProjectIdsInvolved = new Set([...originalProjectIds, ...newProjectIds]);

    allProjectIdsInvolved.forEach(projectId => {
        const projectRef = doc(db, "projects", projectId);
        const wasMember = originalProjectIds.has(projectId);
        const isMember = newProjectIds.has(projectId);

        if (wasMember && !isMember) {
            batch.update(projectRef, { userIds: arrayRemove(userId) });
        } else if (!wasMember && isMember) {
            batch.update(projectRef, { userIds: arrayUnion(userId) });
        }
    });
    
    // Handle managed projects changes
    if (userData.role === 'manager' || originalUser.role === 'manager') {
        const originalManagedIds = new Set(originalUser.managedProjectIds || []);
        const newManagedIds = new Set(userData.managedProjectIds || []);
        const allManagedIdsInvolved = new Set([...originalManagedIds, ...newManagedIds]);

        allManagedIdsInvolved.forEach(projectId => {
            const projectRef = doc(db, "projects", projectId);
            const wasManager = originalManagedIds.has(projectId);
            const isManager = newManagedIds.has(projectId);

            if (wasManager && !isManager) {
                // This logic seems complex to handle here, as we don't remove managers from projects, just their role.
                // The main update happens on the user object itself. Let's ensure user object is correct.
            } else if (!wasManager && isManager) {
                 // The user object update handles this.
            }
        });
    }


    await batch.commit();
}


export async function deleteUserInFirestore(userId: string) {
    const db = getFirestore();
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
    
    try {
        await admin.auth().deleteUser(userId);
    } catch(error: any) {
        console.warn(`Could not delete user from Auth (uid: ${userId}). This may be because they were already deleted. Error: ${error.message}`);
    }

    await batch.commit();
}


// --- Project Actions ---
export async function addProjectInFirestore(projectData: Pick<Project, 'name' | 'userIds'>, managerIds: string[]) {
    const db = getFirestore();
    const batch = db.batch();

    const newProjectRef = doc(collection(db, "projects"));
    batch.set(newProjectRef, { ...projectData, id: newProjectRef.id });

    projectData.userIds.forEach(userId => {
        const userRef = doc(db, "users", userId);
        batch.update(userRef, { projectIds: arrayUnion(newProjectRef.id) });
    });

    managerIds.forEach(managerId => {
        const managerRef = doc(db, "users", managerId);
        batch.update(managerRef, { managedProjectIds: arrayUnion(newProjectRef.id) });
    });

    await batch.commit();
}

export async function editProjectInFirestore(projectId: string, projectData: Pick<Project, 'name' | 'userIds'>, managerIds: string[]) {
    const db = getFirestore();
    const batch = db.batch();
    const projectRef = doc(db, "projects", projectId);

    const originalProjectDoc = await projectRef.get();
    if (!originalProjectDoc.exists()) throw new Error("Project not found.");
    const originalProject = originalProjectDoc.data() as Project;

    batch.update(projectRef, { name: projectData.name, userIds: projectData.userIds });
    
    const originalUserIds = new Set(originalProject.userIds);
    const newUserIds = new Set(projectData.userIds);
    const allUserIdsInvolved = new Set([...originalUserIds, ...newUserIds]);

    allUserIdsInvolved.forEach(userId => {
        const userRef = doc(db, "users", userId);
        const wasMember = originalUserIds.has(userId);
        const isMember = newUserIds.has(userId);
        if (wasMember && !isMember) {
            batch.update(userRef, { projectIds: arrayRemove(projectId) });
        } else if (!wasMember && isMember) {
            batch.update(userRef, { projectIds: arrayUnion(projectId) });
        }
    });

    const allManagersQuery = query(collection(db, "users"), where("role", "==", "manager"));
    const allManagersSnapshot = await getDocs(allManagersQuery);
    const allManagers = allManagersSnapshot.docs.map(d => d.data() as User);

    const originalManagerIds = new Set(
        allManagers.filter(m => m.managedProjectIds?.includes(projectId)).map(m => m.id)
    );
    const newManagerIds = new Set(managerIds);
    const allManagerIdsInvolved = new Set([...originalManagerIds, ...newManagerIds]);

    allManagerIdsInvolved.forEach(managerId => {
        const managerRef = doc(db, "users", managerId);
        const wasManager = originalManagerIds.has(managerId);
        const isManager = newManagerIds.has(managerId);
        if (wasManager && !isManager) {
            batch.update(managerRef, { managedProjectIds: arrayRemove(projectId) });
        } else if (!wasManager && isManager) {
            batch.update(managerRef, { managedProjectIds: arrayUnion(projectId) });
        }
    });
    
    await batch.commit();
}

export async function deleteProjectInFirestore(projectId: string) {
    const db = getFirestore();
    const batch = db.batch();
    const projectRef = doc(db, "projects", projectId);

    const projectDoc = await projectRef.get();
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


// --- Task Actions ---
export async function addTaskInFirestore(taskData: Omit<Task, 'id' | 'createdAt' | 'comments'>) {
    const db = getFirestore();
    const newTaskRef = doc(collection(db, "tasks"));
    const newTaskPayload = {
        ...taskData,
        id: newTaskRef.id,
        description: taskData.description || "",
        dueDate: (taskData.dueDate && typeof taskData.dueDate === 'string' && taskData.dueDate.trim() !== '') ? Timestamp.fromDate(new Date(taskData.dueDate)) : null,
        createdAt: Timestamp.now(),
        comments: [],
        acceptedByIds: [],
        estimatedHours: taskData.estimatedHours || 0,
    };
    await newTaskRef.set(newTaskPayload);
}

export async function editTaskInFirestore(taskId: string, taskData: Partial<Omit<Task, 'id' | 'createdAt' | 'comments'>>) {
    const db = getFirestore();
    const taskDocRef = doc(db, "tasks", taskId);
    const dataToUpdate: { [key: string]: any } = { ...taskData };
    
    if (taskData.hasOwnProperty('dueDate')) {
        if (taskData.dueDate && typeof taskData.dueDate === 'string' && taskData.dueDate.trim() !== '') {
            dataToUpdate.dueDate = Timestamp.fromDate(new Date(taskData.dueDate));
        } else {
            dataToUpdate.dueDate = null;
        }
    }
    
    await taskDocRef.update(dataToUpdate);
}

export async function deleteTaskInFirestore(taskId: string) {
    const db = getFirestore();
    const taskDocRef = doc(db, "tasks", taskId);
    await taskDocRef.delete();
}

export async function addCommentToTaskInFirestore(taskId: string, commentData: Omit<Comment, 'id' | 'createdAt' | 'likes'>) {
    const db = getFirestore();
    const taskDocRef = doc(db, "tasks", taskId);
    const newComment: Comment = {
        ...commentData,
        id: uuidv4(),
        createdAt: new Date().toISOString(),
        likes: [],
    };
    await taskDocRef.update({
        comments: arrayUnion(newComment)
    });
}

export async function acceptTaskInFirestore(taskId: string, userId: string) {
    if (!userId) return;
    const db = getFirestore();
    const taskDocRef = doc(db, "tasks", taskId);
    await taskDocRef.update({
        acceptedByIds: arrayUnion(userId)
    });
}

export async function toggleCommentLikeInFirestore(taskId: string, commentId: string, userId: string) {
    if (!userId) return;
    const db = getFirestore();
    const taskRef = doc(db, "tasks", taskId);
  
    try {
      await runTransaction(db, async (transaction) => {
        const taskDoc = await transaction.get(taskRef);
        if (!taskDoc.exists()) {
          throw "Task does not exist!";
        }
  
        const taskData = taskDoc.data() as Task;
        const comments = taskData.comments || [];
        const commentIndex = comments.findIndex(c => c.id === commentId);
  
        if (commentIndex === -1) {
          throw "Comment not found!";
        }
  
        const comment = comments[commentIndex];
        const likes = comment.likes || [];
        const userLikeIndex = likes.indexOf(userId);
  
        if (userLikeIndex === -1) {
          likes.push(userId);
        } else {
          likes.splice(userLikeIndex, 1);
        }
  
        comment.likes = likes;
        comments[commentIndex] = comment;
  
        transaction.update(taskRef, { comments: comments });
      });
    } catch (e) {
      console.error("Transaction failed: ", e);
      throw e;
    }
}
import type { User, Project, Task, Comment } from "@/lib/types";
    

    