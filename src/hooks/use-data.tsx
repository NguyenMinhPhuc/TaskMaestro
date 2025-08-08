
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
    listenToTasks: (groupId: string) => () => void;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export function DataProvider({ children }: { children: ReactNode }) {
    const [users, setUsers] = useState<User[]>([]);
    const [groups, setGroups] = useState<Group[]>([]);
    const [tasks, setTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchData = useCallback(() => {
        setLoading(true);

        const usersQuery = collection(db, "users");
        const groupsQuery = collection(db, "groups");
        
        let initialLoads = 0;
        const requiredLoads = 2; // users and groups

        const checkLoadingDone = () => {
            initialLoads++;
            if (initialLoads >= requiredLoads) {
                setLoading(false);
            }
        }

        const unsubscribeUsers = onSnapshot(usersQuery, (snapshot) => {
            const usersData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
            setUsers(usersData);
            if (initialLoads < requiredLoads) checkLoadingDone();
        }, (error) => {
            console.error("Error fetching users:", error);
            if (initialLoads < requiredLoads) checkLoadingDone();
        });

        const unsubscribeGroups = onSnapshot(groupsQuery, (snapshot) => {
            const groupsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Group));
            setGroups(groupsData);
            if (initialLoads < requiredLoads) checkLoadingDone();
        }, (error) => {
            console.error("Error fetching groups:", error);
            if (initialLoads < requiredLoads) checkLoadingDone();
        });

        return () => {
            unsubscribeUsers();
            unsubscribeGroups();
        };
    }, []);

    useEffect(() => {
        const unsubscribe = fetchData();
        return () => unsubscribe();
    }, [fetchData]);

    const refreshData = useCallback(() => {
        // This will re-trigger the useEffect
        fetchData();
    }, [fetchData]);

    const listenToTasks = useCallback((groupId: string) => {
        const tasksQuery = query(collection(db, "tasks"), where("groupId", "==", groupId));

        const unsubscribeTasks = onSnapshot(tasksQuery, (snapshot) => {
            const tasksData = snapshot.docs.map(doc => {
                const data = doc.data();
                return {
                    id: doc.id,
                    ...data,
                    createdAt: (data.createdAt as Timestamp)?.toDate().toISOString(),
                    dueDate: data.dueDate ? (typeof data.dueDate === 'string' ? data.dueDate : (data.dueDate as Timestamp)?.toDate().toISOString().split('T')[0]) : null,
                    comments: data.comments?.map((c: any) => ({
                        ...c,
                        createdAt: (c.createdAt as Timestamp)?.toDate().toISOString()
                    })) || []
                } as Task
            });
            setTasks(tasksData);
        }, (error) => {
            console.error(`Error fetching tasks for group ${groupId}:`, error);
        });

        return unsubscribeTasks;
    }, []);
    
    const seedData = async () => {
        console.log("Checking if seeding is needed...");
        setLoading(true);
        const usersQuerySnapshot = await getDocs(collection(db, "users"));
        if (!usersQuerySnapshot.empty) {
            console.log("Database already seeded.");
            setLoading(false);
            return;
        }
        
        console.log("Seeding database...");
        const batch = writeBatch(db);
        const seededUserIds: { [key: string]: string } = {};

        for (const user of demoUsers) {
            try {
                // IMPORTANT: In a real app, never hardcode passwords. This is for demo purposes.
                // This will fail if the user already exists in Firebase Auth from a previous seed.
                const userCredential = await createUserWithEmailAndPassword(auth, user.email, user.password as string);
                const firebaseUid = userCredential.user.uid;
                seededUserIds[user.username] = firebaseUid;
                
                // Don't store password in Firestore
                const { password, ...userDataForFirestore } = user;
                const userDocRef = doc(db, "users", firebaseUid);
                
                const finalUserData = {
                    ...userDataForFirestore,
                    id: firebaseUid, // Ensure ID is set
                    managedGroupIds: user.managedGroupIds || [],
                };
                
                batch.set(userDocRef, finalUserData);

            } catch (error: any) {
                 if (error.code === 'auth/email-already-in-use') {
                    console.warn(`User ${user.email} already exists in Auth. Checking Firestore...`);
                    // If user exists in Auth, find their Firestore document to get the UID
                    const userQuery = query(collection(db, "users"), where("email", "==", user.email));
                    const existingUserSnapshot = await getDocs(userQuery);
                    if (!existingUserSnapshot.empty) {
                        const existingUserId = existingUserSnapshot.docs[0].id;
                        seededUserIds[user.username] = existingUserId;
                        console.log(`Found existing user in Firestore with ID: ${existingUserId}`);
                    } else {
                        // This is a problematic state: user in Auth but not in DB.
                        // For this demo, we'll log an error and skip.
                        console.error(`Auth user ${user.email} exists but has no Firestore record. This should not happen.`);
                    }
                } else {
                    console.error(`Error creating user ${user.email} during seeding:`, error);
                    setLoading(false);
                    throw error; // Rethrow to notify the caller
                }
            }
        }
        
        // Seed groups and correctly map userIds
        initialGroups.forEach(group => {
            const groupDocRef = doc(db, "groups", group.id);
            // Map usernames to the newly created UIDs for the group's user list
            const userIdsForGroup = initialUsers
                .filter(u => u.groupIds.includes(group.id))
                .map(u => seededUserIds[u.username])
                .filter(Boolean); // Filter out any undefineds if a user failed to create

            batch.set(groupDocRef, { ...group, userIds: userIdsForGroup });
        });

        try {
            await batch.commit();
            console.log("Database seeded successfully!");
            // Manually trigger a data refresh to ensure components re-render with seeded data
            refreshData();
        } catch (error) {
            console.error("Error committing seed batch:", error);
            throw new Error("Failed to write seed data to the database.");
        } finally {
            setLoading(false);
        }
    };
    
    // --- User Actions ---
    const addUser = async (userData: Omit<User, 'id'>) => {
        if (users.some(u => u.email === userData.email)) {
            throw new Error("Người dùng với email này đã tồn tại.");
        }

        const password = 'password' in userData ? userData.password : 'password';
        if (!password) {
             throw new Error("Mật khẩu là bắt buộc khi tạo người dùng mới.");
        }

        try {
            // 1. Create user in Firebase Auth
            const userCredential = await createUserWithEmailAndPassword(auth, userData.email, password);
            const firebaseUid = userCredential.user.uid;

            // 2. Prepare data for Firestore (without password)
            const { password: _, ...userDataForFirestore } = userData;
            
            const finalUserData = {
                ...userDataForFirestore,
                id: firebaseUid, // Ensure ID is the UID from Auth
                managedGroupIds: userData.role === 'manager' ? userData.managedGroupIds : [],
            };

            // 3. Create user document in Firestore and update groups in a batch
            const batch = writeBatch(db);
            const userDocRef = doc(db, "users", firebaseUid);
            batch.set(userDocRef, finalUserData);

            // Update groups
            userData.groupIds.forEach(groupId => {
                const groupDocRef = doc(db, "groups", groupId);
                batch.update(groupDocRef, { userIds: arrayUnion(firebaseUid) });
            });

            await batch.commit();
            console.log(`User ${userData.email} created successfully with UID: ${firebaseUid}`);

        } catch (error: any) {
            console.error("Error creating user:", error);
            // Provide a more user-friendly error message
            if (error.code === 'auth/email-already-in-use') {
                throw new Error('Email này đã được sử dụng. Vui lòng chọn một email khác.');
            } else if (error.code === 'auth/weak-password') {
                 throw new Error('Mật khẩu quá yếu. Vui lòng chọn mật khẩu khác an toàn hơn.');
            }
            throw new Error('Không thể tạo người dùng. Vui lòng thử lại.');
        }
    };

    const editUser = async (userId: string, userData: Partial<Omit<User, 'id'>>) => {
        const userDocRef = doc(db, "users", userId);
        const originalUserDoc = await getDoc(userDocRef);
        if (!originalUserDoc.exists()) {
            throw new Error("User not found.");
        }
        const originalUser = originalUserDoc.data() as User;

        // Update the user document
        await updateDoc(userDocRef, userData);
        
        // Update group memberships if they've changed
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
        // WARNING: This is a client-side delete, which is not secure for production.
        // A Cloud Function is the recommended way to handle user deletion to ensure
        // atomicity (delete from Auth, Firestore, Storage, etc., all at once).
        console.warn("This is a client-side delete, which is not secure for production. A Cloud Function is recommended.");
        
        // Delete user from Firestore
        await deleteDoc(doc(db, "users", userId));

        // Remove user from all groups they were a member of
        const batch = writeBatch(db);
        groups.forEach(group => {
            if (group.userIds.includes(userId)) {
                const groupDocRef = doc(db, "groups", group.id);
                batch.update(groupDocRef, { userIds: arrayRemove(userId) });
            }
        });
        await batch.commit();

        // Unassign all tasks assigned to the deleted user
        const tasksToUpdate = query(collection(db, "tasks"), where("assigneeId", "==", userId));
        const taskSnapshot = await getDocs(tasksToUpdate);
        const taskBatch = writeBatch(db);
        taskSnapshot.forEach(taskDoc => {
            taskBatch.update(taskDoc.ref, { assigneeId: null });
        });
        await taskBatch.commit();
        
        // Deleting the user from Firebase Auth requires admin privileges and should be
        // handled by a backend/Cloud Function. We cannot do it securely on the client.
        console.error("User deletion from Firebase Auth must be handled by a backend/Cloud Function.");
    };
    
    // --- Task Actions ---
    const addTask = async (taskData: Omit<Task, 'id' | 'createdAt' | 'comments'>) => {
        const newTask = {
            ...taskData,
            dueDate: taskData.dueDate ? Timestamp.fromDate(new Date(taskData.dueDate)) : null,
            createdAt: Timestamp.now(),
            comments: [],
        };
        await addDoc(collection(db, "tasks"), newTask);
    };

    const editTask = async (taskId: string, taskData: Partial<Omit<Task, 'id' | 'createdAt' | 'comments'>>) => {
        const taskDocRef = doc(db, "tasks", taskId);
        const dataToUpdate: { [key: string]: any } = { ...taskData };
        if (taskData.dueDate) {
            // Ensure date is handled correctly
            dataToUpdate.dueDate = Timestamp.fromDate(new Date(taskData.dueDate));
        }
        await updateDoc(taskDocRef, dataToUpdate);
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
        addCommentToTask,
        listenToTasks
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
