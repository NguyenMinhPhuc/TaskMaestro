
"use server";

import { generateTaskReport } from "@/ai/flows/generate-task-report";
import { auth as adminAuth } from 'firebase-admin';
import { getFirestore, Timestamp, arrayUnion, updateDoc } from 'firebase-admin/firestore';
import { initFirebaseAdmin } from "@/lib/firebase-admin";
import type { User, Task, Comment } from "@/lib/types";
import { v4 as uuidv4 } from 'uuid';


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

export async function generateTaskSummary(task: Task, assignees: User[]): Promise<{ summaryText?: string; error?: string }> {
    console.log("1. [Server Action] generateTaskSummary called with task:", task.text);
    if (!task) {
        return { error: "Dữ liệu công việc không hợp lệ."};
    }

    try {
        console.log("2. [Server Action] Calling AI flow...");
        const summaryResult = await generateTaskReport({
            task: JSON.stringify(task),
            assignees: JSON.stringify(assignees),
        });
        console.log("3. [Server Action] AI flow returned:", summaryResult);
        
        return { summaryText: summaryResult.summaryText };

    } catch (error: any) {
        console.error("4. [Server Action] CRITICAL ERROR generating summary:", error);
        return { error: `Không thể tạo báo cáo tóm tắt. Lỗi: ${error.message}` };
    }
}


// --- User Creation Action ---
export async function createUser(userData: Omit<User, 'id'> & { password?: string }): Promise<{ success: boolean; error?: string }> {
    await initFirebaseAdmin();
    
    if (!userData.password) {
        return { success: false, error: "Mật khẩu là bắt buộc khi tạo người dùng mới." };
    }

    try {
        // 1. Create user in Firebase Auth
        const userRecord = await adminAuth().createUser({
            email: userData.email,
            password: userData.password,
            displayName: userData.name,
            photoURL: userData.avatar,
        });

        // 2. Create user document in Firestore
        const db = getFirestore();
        const userDocRef = db.collection('users').doc(userRecord.uid);
        
        // Don't store password in Firestore
        const { password, ...firestoreUserData } = userData;

        await userDocRef.set({
            ...firestoreUserData,
            id: userRecord.uid // Ensure the ID matches the Auth UID
        });

        // 3. Update project memberships if any
        if (firestoreUserData.projectIds && firestoreUserData.projectIds.length > 0) {
            const batch = db.batch();
            firestoreUserData.projectIds.forEach(projectId => {
                const projectRef = db.collection('projects').doc(projectId);
                batch.update(projectRef, { userIds: adminAuth.firestore.FieldValue.arrayUnion(userRecord.uid) });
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
