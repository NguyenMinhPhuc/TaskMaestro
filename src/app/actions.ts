
"use server";

import type { User, Project, Task, Comment } from "@/lib/types";
import { v4 as uuidv4 } from 'uuid';
import serviceAccountJson from '@/../serviceAccountKey.json';
import { generateTaskReport } from "@/ai/flows/generate-task-report";
import { suggestDueDate } from "@/ai/flows/suggest-due-date";


// Cast the imported JSON to the type Firebase Admin expects
const serviceAccount = serviceAccountJson as {
    project_id: string;
    private_key: string;
    client_email: string;
};

// Helper function to initialize Firebase Admin SDK lazily and dynamically
const initFirebaseAdmin = async () => {
    const admin = await import('firebase-admin');
    if (!admin.apps.length) {
        try {
            admin.initializeApp({
                credential: admin.credential.cert({
                    projectId: serviceAccount.project_id,
                    clientEmail: serviceAccount.client_email,
                    privateKey: serviceAccount.private_key.replace(/\\n/g, '\n'),
                }),
            });
        } catch (error: any) {
            console.error('Firebase Admin Initialization Error:', error);
            throw new Error(`Failed to initialize Firebase Admin SDK. Ensure your serviceAccountKey.json file is valid. Original error: ${error.message}`);
        }
    }
    return {
        admin, // Return the imported admin module
        adminDb: admin.firestore(),
        adminAuth: admin.auth(),
    };
};


// --- User Actions ---
export async function createUser(userData: Omit<User, 'projectIds' | 'managedProjectIds' | 'id'>): Promise<{ success: boolean; error?: string }> {
    const { adminAuth, adminDb } = await initFirebaseAdmin();
    try {
        // Create user in Firebase Authentication
        const userRecord = await adminAuth.createUser({
            email: userData.email,
            password: userData.password,
            displayName: userData.name,
            photoURL: userData.avatar,
        });

        // Create user profile in Firestore
        await adminDb.collection('users').doc(userRecord.uid).set({
            id: userRecord.uid,
            email: userData.email,
            username: userData.username,
            name: userData.name,
            avatar: userData.avatar,
            role: userData.role,
            projectIds: [],
            managedProjectIds: [],
        });

        return { success: true };

    } catch (error: any) {
        console.error("Error creating user:", error);
        if (error.code === 'auth/email-already-exists') {
            return { success: false, error: "This email is already in use." };
        }
        return { success: false, error: "An error occurred while creating the user." };
    }
}

export async function createUsersFromExcel(usersData: Omit<User, 'projectIds' | 'managedProjectIds' | 'id'>[]): Promise<{ success: boolean; results: { email: string, success: boolean, error?: string }[] }> {
    const { adminAuth, adminDb } = await initFirebaseAdmin();
    let successCount = 0;
    const results = [];

    for (const userData of usersData) {
        const result = await createUser(userData);
        if (result.success) {
            successCount++;
        }
        results.push({ email: userData.email, success: result.success, error: result.error });
    }

    return { success: successCount === usersData.length, results };
}

export async function editUserInFirestore(userId: string, userData: Partial<Omit<User, 'id'>>) {
    const { adminDb, admin } = await initFirebaseAdmin();
    const { arrayUnion, arrayRemove } = admin.firestore.FieldValue;
    
    const userDocRef = adminDb.collection("users").doc(userId);
    const originalUserDoc = await userDocRef.get();
    if (!originalUserDoc.exists) {
        throw new Error("User not found.");
    }
    const originalUser = originalUserDoc.data() as User;

    const batch = adminDb.batch();

    batch.update(userDocRef, userData);

    // Update user's project memberships
    const originalProjectIds = new Set(originalUser.projectIds || []);
    const newProjectIds = new Set(userData.projectIds || []);
    const allProjectIdsInvolved = Array.from(new Set([...originalProjectIds, ...newProjectIds]));

    if (allProjectIdsInvolved.length > 0) {
        // Fetch all potentially involved projects at once to check for existence
        const projectsQuery = await adminDb.collection("projects").where(admin.firestore.FieldPath.documentId(), 'in', allProjectIdsInvolved).get();
        const existingProjectIds = new Set(projectsQuery.docs.map(doc => doc.id));

        allProjectIdsInvolved.forEach(projectId => {
             // Only update projects that actually exist
            if (existingProjectIds.has(projectId)) {
                const projectRef = adminDb.collection("projects").doc(projectId);
                const wasMember = originalProjectIds.has(projectId);
                const isMember = newProjectIds.has(projectId);

                if (wasMember && !isMember) {
                    batch.update(projectRef, { userIds: arrayRemove(userId) });
                } else if (!wasMember && isMember) {
                    batch.update(projectRef, { userIds: arrayUnion(userId) });
                }
            }
        });
    }

    await batch.commit();
}

export async function addUsersToProjectInFirestore(userIds: string[], projectId: string) {
    const { adminDb, admin } = await initFirebaseAdmin();
    const { arrayUnion } = admin.firestore.FieldValue;
    const batch = adminDb.batch();

    const projectRef = adminDb.collection("projects").doc(projectId);
    
    // Add users to project's userIds
    batch.update(projectRef, { userIds: arrayUnion(...userIds) });

    // Add project to each user's projectIds
    userIds.forEach(userId => {
        const userRef = adminDb.collection("users").doc(userId);
        batch.update(userRef, { projectIds: arrayUnion(projectId) });
    });

    await batch.commit();
}

export async function updateUserPassword(userId: string, newPassword: string): Promise<{ success: boolean; error?: string }> {
    const { adminAuth } = await initFirebaseAdmin();
    try {
        await adminAuth.updateUser(userId, {
            password: newPassword,
        });
        return { success: true };
    } catch (error: any) {
        console.error("Error updating password:", error);
        return { success: false, error: `Could not update password: ${error.message}` };
    }
}

export async function deleteUserInFirestore(userId: string) {
    const { adminAuth, adminDb, admin } = await initFirebaseAdmin();
    const { arrayRemove } = admin.firestore.FieldValue;
    const batch = adminDb.batch();
    
    // 1. Delete user from Firebase Auth
    try {
        await adminAuth.deleteUser(userId);
    } catch(error: any) {
        console.error(`Failed to delete user from Auth: ${userId}`, error);
        // If user not in auth, we can still proceed to delete from Firestore
        if (error.code !== 'auth/user-not-found') {
            throw new Error('Failed to delete user from Authentication service.');
        }
    }

    // 2. Remove user from all projects they are a member of
    const userDocRef = adminDb.collection('users').doc(userId);
    const userDoc = await userDocRef.get();
    if (userDoc.exists) {
        const userData = userDoc.data() as User;
        const projectIds = userData.projectIds || [];
        
        projectIds.forEach(projectId => {
            const projectRef = adminDb.collection('projects').doc(projectId);
            batch.update(projectRef, { userIds: arrayRemove(userId) });
        });
        
        // Remove from tasks assigneeIds
        const tasksQuery = adminDb.collection('tasks').where('assigneeIds', 'array-contains', userId);
        const tasksSnapshot = await tasksQuery.get();
        tasksSnapshot.forEach(taskDoc => {
            batch.update(taskDoc.ref, { assigneeIds: arrayRemove(userId) });
        });
        
        // 3. Delete the user document from Firestore
        batch.delete(userDocRef);
    }

    await batch.commit();
}


// --- Project Actions ---
export async function addProjectInFirestore(projectData: Omit<Project, 'id' | 'managerIds'>, managerIds: string[]) {
    const { adminDb, admin } = await initFirebaseAdmin();
    const { arrayUnion } = admin.firestore.FieldValue;
    const batch = adminDb.batch();

    const newProjectRef = adminDb.collection("projects").doc();
    
    const dataToCreate: Project = {
        ...projectData,
        id: newProjectRef.id,
        managerIds: managerIds,
        startDate: projectData.startDate || null,
        endDate: projectData.endDate || null,
    }

    batch.set(newProjectRef, dataToCreate);

    // Add project to users' projectIds
    projectData.userIds.forEach(userId => {
        const userRef = adminDb.collection("users").doc(userId);
        batch.update(userRef, { projectIds: arrayUnion(newProjectRef.id) });
    });

    // Add project to managers' managedProjectIds
    managerIds.forEach(managerId => {
        const managerRef = adminDb.collection("users").doc(managerId);
        batch.update(managerRef, { managedProjectIds: arrayUnion(newProjectRef.id) });
    });

    await batch.commit();
}

export async function editProjectInFirestore(projectId: string, projectData: Omit<Project, 'id' | 'managerIds'>, managerIds: string[]) {
    const { adminDb, admin } = await initFirebaseAdmin();
    const { arrayUnion, arrayRemove } = admin.firestore.FieldValue;
    const batch = adminDb.batch();
    const projectRef = adminDb.collection("projects").doc(projectId);

    const originalProjectDoc = await projectRef.get();
    if (!originalProjectDoc.exists) throw new Error("Project not found.");
    const originalProject = originalProjectDoc.data() as Project;

    // Update project details
    batch.update(projectRef, { 
        name: projectData.name, 
        userIds: projectData.userIds,
        managerIds: managerIds,
        startDate: projectData.startDate || null,
        endDate: projectData.endDate || null,
    });
    
    // Update user memberships
    const originalUserIds = new Set(originalProject.userIds);
    const newUserIds = new Set(projectData.userIds);
    const allUserIdsInvolved = new Set([...originalUserIds, ...newUserIds]);

    allUserIdsInvolved.forEach(userId => {
        const userRef = adminDb.collection("users").doc(userId);
        const wasMember = originalUserIds.has(userId);
        const isMember = newUserIds.has(userId);
        if (wasMember && !isMember) {
            batch.update(userRef, { projectIds: arrayRemove(projectId) });
        } else if (!wasMember && isMember) {
            batch.update(userRef, { projectIds: arrayUnion(projectId) });
        }
    });

    // Update manager assignments
    const allManagersQuery = adminDb.collection("users").where("role", "==", "manager");
    const allManagersSnapshot = await allManagersQuery.get();
    const allManagers = allManagersSnapshot.docs.map(d => d.data() as User);

    const originalManagerIds = new Set(
        allManagers.filter(m => m.managedProjectIds?.includes(projectId)).map(m => m.id)
    );
    const newManagerIds = new Set(managerIds);
    const allManagerIdsInvolved = new Set([...originalManagerIds, ...newManagerIds]);

    allManagerIdsInvolved.forEach(managerId => {
        const managerRef = adminDb.collection("users").doc(managerId);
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
    const { adminDb, admin } = await initFirebaseAdmin();
    const { arrayRemove } = admin.firestore.FieldValue;
    const batch = adminDb.batch();
    const projectRef = adminDb.collection("projects").doc(projectId);

    const projectDoc = await projectRef.get();
    if (!projectDoc.exists) throw new Error("Project not found.");
    const project = projectDoc.data() as Project;

    // Delete all tasks in the project
    const tasksQuery = adminDb.collection("tasks").where("projectId", "==", projectId);
    const tasksSnapshot = await tasksQuery.get();
    if(!tasksSnapshot.empty){
        tasksSnapshot.forEach(taskDoc => {
            batch.delete(taskDoc.ref);
        });
    }

    // Remove project from users' projectIds list
    project.userIds.forEach(userId => {
        const userRef = adminDb.collection("users").doc(userId);
        batch.update(userRef, { projectIds: arrayRemove(projectId) });
    });

    // Remove project from managers' managedProjectIds list
    const managersQuery = adminDb.collection("users").where("role", "==", "manager").where("managedProjectIds", "array-contains", projectId);
    const managersSnapshot = await managersQuery.get();
    managersSnapshot.forEach(managerDoc => {
        const managerRef = adminDb.collection("users").doc(managerDoc.id);
        batch.update(managerRef, { managedProjectIds: arrayRemove(projectId) });
    });
    
    // Finally, delete the project itself
    batch.delete(projectRef);

    await batch.commit();
}


// --- Task Actions ---
export async function addTaskInFirestore(taskData: Omit<Task, 'id' | 'createdAt' | 'comments'>) {
    const { adminDb, admin } = await initFirebaseAdmin();
    const { Timestamp } = admin.firestore;
    const newTaskRef = adminDb.collection("tasks").doc();
    const newTaskPayload = {
        ...taskData,
        id: newTaskRef.id,
        description: taskData.description || "",
        dueDate: (taskData.dueDate && typeof taskData.dueDate === 'string' && taskData.dueDate.trim() !== '') ? Timestamp.fromDate(new Date(taskData.dueDate)) : null,
        createdAt: Timestamp.now(),
        comments: [],
        links: taskData.links || [],
        acceptedByIds: [],
        estimatedHours: taskData.estimatedHours || 0,
        isOverdue: false,
    };
    await newTaskRef.set(newTaskPayload);
}

export async function editTaskInFirestore(taskId: string, taskData: Partial<Omit<Task, 'id' | 'createdAt' | 'comments'>>) {
    const { adminDb, admin } = await initFirebaseAdmin();
    const { Timestamp } = admin.firestore;
    const taskDocRef = adminDb.collection("tasks").doc(taskId);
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
    const { adminDb } = await initFirebaseAdmin();
    const taskDocRef = adminDb.collection("tasks").doc(taskId);
    await taskDocRef.delete();
}

export async function addCommentToTaskInFirestore(taskId: string, commentData: Omit<Comment, 'id' | 'createdAt' | 'likes'>) {
    const { adminDb, admin } = await initFirebaseAdmin();
    const { arrayUnion } = admin.firestore.FieldValue;
    const taskDocRef = adminDb.collection("tasks").doc(taskId);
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

export async function deleteCommentFromTaskInFirestore(taskId: string, commentId: string) {
    const { adminDb, admin } = await initFirebaseAdmin();
    const taskRef = adminDb.collection("tasks").doc(taskId);

    try {
        await adminDb.runTransaction(async (transaction) => {
            const taskDoc = await transaction.get(taskRef);
            if (!taskDoc.exists) {
                throw new Error("Task does not exist!");
            }

            const taskData = taskDoc.data() as Task;
            const comments = taskData.comments || [];
            
            const updatedComments = comments.filter(c => c.id !== commentId);

            transaction.update(taskRef, { comments: updatedComments });
        });
    } catch (e) {
        console.error("Delete comment transaction failed: ", e);
        throw e;
    }
}

export async function acceptTaskInFirestore(taskId: string, userId: string) {
    const { adminDb, admin } = await initFirebaseAdmin();
    const { arrayUnion } = admin.firestore.FieldValue;
    if (!userId) return;
    const taskDocRef = adminDb.collection("tasks").doc(taskId);
    await taskDocRef.update({
        acceptedByIds: arrayUnion(userId)
    });
}

export async function toggleCommentLikeInFirestore(taskId: string, commentId: string, userId: string) {
    const { adminDb, admin } = await initFirebaseAdmin();
    if (!userId) return;
    const taskRef = adminDb.collection("tasks").doc(taskId);
  
    try {
      await adminDb.runTransaction(async (transaction) => {
        const taskDoc = await transaction.get(taskRef);
        if (!taskDoc.exists) {
          throw new Error("Task does not exist!");
        }
  
        const taskData = taskDoc.data() as Task;
        const comments = taskData.comments || [];
        const commentIndex = comments.findIndex(c => c.id === commentId);
  
        if (commentIndex === -1) {
          throw new Error("Comment not found!");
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

export async function confirmTaskOverdueInFirestore(taskId: string) {
    const { adminDb } = await initFirebaseAdmin();
    const taskDocRef = adminDb.collection("tasks").doc(taskId);
    await taskDocRef.update({ isOverdue: true });
}

// --- AI Flow Actions ---
export async function getSuggestedDueDate(taskDescription: string): Promise<{ suggestedDueDate?: string; error?: string }> {
  if (!taskDescription.trim()) {
    return { error: "Task description cannot be empty." };
  }

  try {
    const result = await suggestDueDate({ taskDescription });
    return { suggestedDueDate: result.suggestedDueDate };
  } catch (error) {
    console.error("Error suggesting due date:", error);
    return { error: "Failed to suggest a due date. Please try again." };
  }
}

export async function generateTaskSummary(task: Task, assignees: User[], template?: string): Promise<{ summaryText?: string; error?: string }> {
    if (!task) {
        return { error: "Invalid task data."};
    }

    try {
        const result = await generateTaskReport({
            task,
            assignees,
            template: template || undefined,
        });
        
        return { summaryText: result.summaryText };

    } catch (error: any) {
        console.error("CRITICAL ERROR generating summary:", error);
        return { error: `Could not generate summary report. Error: ${error.message}` };
    }
}
