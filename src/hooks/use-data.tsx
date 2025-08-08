
"use client";

import { useState, useEffect, createContext, useContext, ReactNode, useCallback } from 'react';
import type { User, Group, Task, Comment } from '@/lib/types';
import { initialUsers, initialGroups } from '@/lib/data';
import { v4 as uuidv4 } from 'uuid';
import { db, auth } from '@/lib/firebase';
import { 
    collection, 
    onSnapshot, 
    doc, 
    setDoc, 
    addDoc, 
    updateDoc, 
    deleteDoc, 
    writeBatch,
    getDocs,
    arrayUnion,
    arrayRemove,
    query,
    where,
    Timestamp,
    getDoc,
} from 'firebase/firestore';
import { createUserWithEmailAndPassword } from 'firebase/auth';


const demoUsers = initialUsers.map(u => ({ email: `${u.username}@example.com`, ...u }));

interface DataContextType {
    users: User[];
    groups: Group[];
    tasks: Task[];
    demoUsers: User[];
    loading: boolean;
    seedData: () => Promise<void>;
    refreshData: () => void;
    
    // User actions
    addUser: (userData: Omit<User, 'id'>) => Promise<void>;
    editUser: (userId: string, userData: Partial<Omit<User, 'id'>>) => Promise<void>;
    deleteUser: (userId: string) => Promise<void>;
    
    // Task actions
    addTask: (taskData: Omit<Task, 'id' | 'createdAt' | 'comments'>) => Promise<void>;
    editTask: (taskId: string, taskData: Partial<Omit<Task, 'id'| 'createdAt' | 'comments'>>) => Promise<void>;
    deleteTask: (taskId: string) => Promise<void>;
    addCommentToTask: (taskId: string, commentData: Omit<Comment, 'id' | 'createdAt'>) => Promise<void>;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export function DataProvider({ children }: { children: ReactNode }) {
    const [users, setUsers] = useState<User[]>([]);
    const [groups, setGroups] = useState<Group[]>([]);
    const [tasks, setTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(true);

    const refreshData = useCallback(() => {
        // This function will now be implicitly handled by onSnapshot listeners.
        // We can keep it for manual refresh triggers if needed in the UI.
        console.log("Real-time listeners are active. Data is always fresh.");
    }, []);

    useEffect(() => {
        setLoading(true);
        const unsubscribeUsers = onSnapshot(collection(db, "users"), (snapshot) => {
            const usersData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
            setUsers(usersData);
        });

        const unsubscribeGroups = onSnapshot(collection(db, "groups"), (snapshot) => {
            const groupsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Group));
            setGroups(groupsData);
        });

        const unsubscribeTasks = onSnapshot(collection(db, "tasks"), (snapshot) => {
            const tasksData = snapshot.docs.map(doc => {
                const data = doc.data();
                return {
                    id: doc.id,
                    ...data,
                    // Convert Firestore Timestamps to ISO strings
                    createdAt: (data.createdAt as Timestamp)?.toDate().toISOString(),
                    dueDate: (data.dueDate as Timestamp)?.toDate().toISOString().split('T')[0] || null,
                    comments: data.comments?.map((c: any) => ({
                        ...c,
                        createdAt: (c.createdAt as Timestamp)?.toDate().toISOString()
                    })) || []
                } as Task
            });
            setTasks(tasksData);
        });
        
        // Check if data is loaded for the first time
        Promise.all([
             getDocs(collection(db, "users")),
             getDocs(collection(db, "groups")),
             getDocs(collection(db, "tasks")),
        ]).then(() => setLoading(false));

        return () => {
            unsubscribeUsers();
            unsubscribeGroups();
            unsubscribeTasks();
        };
    }, []);
    
    const seedData = async () => {
        setLoading(true);
        console.log("Checking if seeding is needed...");

        const usersQuerySnapshot = await getDocs(collection(db, "users"));
        if (!usersQuerySnapshot.empty) {
            console.log("Database already seeded.");
            setLoading(false);
            return;
        }
        
        console.log("Seeding database...");
        const batch = writeBatch(db);

        // Seed users
        const seededUserIds: { [key: string]: string } = {};

        for (const user of demoUsers) {
            try {
                // 1. Create user in Firebase Auth
                const userCredential = await createUserWithEmailAndPassword(auth, user.email, user.password as string);
                const firebaseUid = userCredential.user.uid;
                
                // Store the original username-to-UID mapping
                seededUserIds[user.username] = firebaseUid;
                
                // 2. Create user document in Firestore
                const { password, ...userDataForFirestore } = user;
                const userDocRef = doc(db, "users", firebaseUid);
                batch.set(userDocRef, userDataForFirestore);

            } catch (error: any) {
                if (error.code === 'auth/email-already-in-use') {
                    console.log(`User ${user.email} already exists in Auth, skipping Auth creation.`);
                     const userQuery = query(collection(db, "users"), where("email", "==", user.email));
                     const existingUserSnapshot = await getDocs(userQuery);
                     if (!existingUserSnapshot.empty) {
                         const existingUserId = existingUserSnapshot.docs[0].id;
                         seededUserIds[user.username] = existingUserId;
                     } else {
                        console.error(`Auth user ${user.email} has no Firestore record. Manual check needed.`);
                     }
                } else {
                    console.error("Error creating user during seeding:", error);
                    throw error;
                }
            }
        }
        
        // Seed groups and correctly map userIds
        initialGroups.forEach(group => {
            const groupDocRef = doc(db, "groups", group.id);
            const userIdsForGroup = initialUsers
                .filter(u => u.groupIds.includes(group.id))
                .map(u => seededUserIds[u.username])
                .filter(Boolean); // Filter out any undefined IDs

            batch.set(groupDocRef, { ...group, userIds: userIdsForGroup });
        });

        try {
            await batch.commit();
            console.log("Database seeded successfully!");
        } catch (error) {
            console.error("Error committing seed batch:", error);
            throw error;
        } finally {
            setLoading(false);
        }
    };
    
    // --- User Actions ---
    const addUser = async (userData: Omit<User, 'id'>) => {
        if (users.some(u => u.email === userData.email)) {
            throw new Error("Người dùng với email này đã tồn tại.");
        }
        
        // This is a simplified user creation for admins. 
        // A real app should use a more secure method, likely via a Cloud Function.
        // For this demo, we can't create Auth users on behalf of others easily on the client.
        // We will just add the user to Firestore. They won't be able to log in.
        console.warn("Creating user in Firestore only. They will not be able to log in without an Auth account.");

        const newUserDoc = await addDoc(collection(db, "users"), { ...userData, password: "password" }); // Add a placeholder
        
        const batch = writeBatch(db);
        userData.groupIds.forEach(groupId => {
            const groupDocRef = doc(db, "groups", groupId);
            batch.update(groupDocRef, { userIds: arrayUnion(newUserDoc.id) });
        });
        await batch.commit();
    };

    const editUser = async (userId: string, userData: Partial<Omit<User, 'id'>>) => {
        const userDocRef = doc(db, "users", userId);
        const originalUserDoc = await getDoc(userDocRef);
        if (!originalUserDoc.exists()) {
            throw new Error("User not found.");
        }
        const originalUser = originalUserDoc.data() as User;

        await updateDoc(userDocRef, userData);
        
        const batch = writeBatch(db);
        const originalGroupIds = new Set(originalUser.groupIds || []);
        const newGroupIds = new Set(userData.groupIds || []);

        groups.forEach(group => {
            const wasMember = originalGroupIds.has(group.id);
            const isMember = newGroupIds.has(group.id);
            const groupDocRef = doc(db, "groups", group.id);

            if (wasMember && !isMember) {
                 batch.update(groupDocRef, { userIds: arrayRemove(userId) });
            }
            if (!wasMember && isMember) {
                 batch.update(groupDocRef, { userIds: arrayUnion(userId) });
            }
        });
        await batch.commit();
    };
    
    const deleteUser = async (userId: string) => {
        console.warn("This is a client-side delete, which is not secure for production. A Cloud Function is recommended.");
        
        // 1. Delete user doc from Firestore
        await deleteDoc(doc(db, "users", userId));

        // 2. Remove user from all groups
        const batch = writeBatch(db);
        groups.forEach(group => {
            if (group.userIds.includes(userId)) {
                const groupDocRef = doc(db, "groups", group.id);
                batch.update(groupDocRef, { userIds: arrayRemove(userId) });
            }
        });
        await batch.commit();

        // 3. Unassign all tasks from the user
        const tasksToUpdate = query(collection(db, "tasks"), where("assigneeId", "==", userId));
        const taskSnapshot = await getDocs(tasksToUpdate);
        const taskBatch = writeBatch(db);
        taskSnapshot.forEach(taskDoc => {
            taskBatch.update(taskDoc.ref, { assigneeId: null });
        });
        await taskBatch.commit();
        
        // 4. Delete user from Firebase Auth (requires admin privileges, must be done on a server/function)
        console.error("User deletion from Firebase Auth must be handled by a backend/Cloud Function.");
    };
    
    // --- Task Actions ---
    const addTask = async (taskData: Omit<Task, 'id' | 'createdAt' | 'comments'>) => {
        const newTask = {
            ...taskData,
            createdAt: Timestamp.now(),
            comments: [],
        };
        await addDoc(collection(db, "tasks"), newTask);
    };

    const editTask = async (taskId: string, taskData: Partial<Omit<Task, 'id' | 'createdAt' | 'comments'>>) => {
        const taskDocRef = doc(db, "tasks", taskId);
        await updateDoc(taskDocRef, taskData);
    };

    const deleteTask = async (taskId: string) => {
        const taskDocRef = doc(db, "tasks", taskId);
        await deleteDoc(taskDocRef);
    };
    
    const addCommentToTask = async (taskId: string, commentData: Omit<Comment, 'id' | 'createdAt'>) => {
        const taskDocRef = doc(db, "tasks", taskId);
        const newComment = {
            ...commentData,
            id: uuidv4(),
            createdAt: Timestamp.now(),
        };
        await updateDoc(taskDocRef, {
            comments: arrayUnion(newComment)
        });
    };


    const value = { 
        users, 
        groups, 
        tasks,
        demoUsers, 
        loading, 
        seedData, 
        refreshData,
        addUser,
        editUser,
        deleteUser,
        addTask,
        editTask,
        deleteTask,
        addCommentToTask
    };

    return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
}
