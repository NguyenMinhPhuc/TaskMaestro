
"use server";

import { suggestDueDate as suggestDueDateFlow } from "@/ai/flows/suggest-due-date";
import { generateTaskSummary } from "@/ai/flows/generate-task-report";
import { auth as adminAuth } from 'firebase-admin';
import { getFirestore, Timestamp, arrayUnion } from 'firebase-admin/firestore';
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

export async function generateSummaryAndPostComment(task: Task, assignees: User[], author: User): Promise<{ success: boolean; error?: string }> {
    if (!task || !author) {
        return { success: false, error: "Dữ liệu công việc hoặc người dùng không hợp lệ."};
    }

    try {
        const summaryResult = await generateTaskSummary({
            task,
            assignees,
        });

        const summaryText = `**Báo cáo tổng kết AI:**\n${summaryResult.summaryText}`;
        
        const newComment: Omit<Comment, 'id'> = {
            text: summaryText,
            createdAt: Timestamp.now(),
            userId: author.id,
            userName: author.name,
            userAvatar: author.avatar,
            likes: [],
        };

        const taskDocRef = getFirestore().collection('tasks').doc(task.id);

        await updateDoc(taskDocRef, {
            comments: arrayUnion({ ...newComment, id: uuidv4() })
        });
        
        return { success: true };

    } catch (error) {
        console.error("Error generating summary and posting comment:", error);
        return { success: false, error: "Không thể tạo báo cáo tóm tắt." };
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
