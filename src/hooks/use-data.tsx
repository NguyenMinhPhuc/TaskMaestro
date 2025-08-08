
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

    const refreshData = useCallback(() => {
        // This function will now be implicitly handled by onSnapshot listeners.
        // We can keep it for manual refresh triggers if needed in the UI.
        console.log("Real-time listeners are active. Data is always fresh.");
    }, []);

    useEffect(() => {
        setLoading(true);

        const usersQuery = collection(db, "users");
        const groupsQuery = collection(db, "groups");
        
        let userCount = -1, groupCount = -1;

        const checkLoadingDone = () => {
            if (userCount !== -1 && groupCount !== -1) {
                setLoading(false);
            }
        }

        const unsubscribeUsers = onSnapshot(usersQuery, (snapshot) => {
            const usersData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
            setUsers(usersData);
            userCount = snapshot.size;
            checkLoadingDone();
        }, (error) => {
            console.error("Error fetching users:", error);
            setLoading(false);
        });

        const unsubscribeGroups = onSnapshot(groupsQuery, (snapshot) => {
            const groupsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Group));
            setGroups(groupsData);
            groupCount = snapshot.size;
            checkLoadingDone();
        }, (error) => {
            console.error("Error fetching groups:", error);
            setLoading(false);
        });

        return () => {
            unsubscribeUsers();
            unsubscribeGroups();
        };
    }, []);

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
        const seededUserIds: { [key: string]: string } = {};

        for (const user of demoUsers) {
            try {
                const userCredential = await createUserWithEmailAndPassword(auth, user.email, user.password as string);
                const firebaseUid = userCredential.user.uid;
                seededUserIds[user.username] = firebaseUid;
                
                const { password, ...userDataForFirestore } = user;
                const userDocRef = doc(db, "users", firebaseUid);
                
                const finalUserData = {
                    ...userDataForFirestore,
                    id: firebaseUid, 
                    managedGroupIds: user.managedGroupIds || [],
                };
                
                batch.set(userDocRef, finalUserData);

            } catch (error: any) {
                 if (error.code === 'auth/email-already-in-use') {
                    console.warn(`User ${user.email} already exists in Auth. Checking Firestore...`);
                    const userQuery = query(collection(db, "users"), where("email", "==", user.email));
                    const existingUserSnapshot = await getDocs(userQuery);
                    if (!existingUserSnapshot.empty) {
                        const existingUserId = existingUserSnapshot.docs[0].id;
                        seededUserIds[user.username] = existingUserId;
                        console.log(`Found existing user in Firestore with ID: ${existingUserId}`);
                    } else {
                        console.error(`Auth user ${user.email} exists but has no Firestore record. This should not happen.`);
                    }
                } else {
                    console.error(`Error creating user ${user.email} during seeding:`, error);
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
                .filter(Boolean);

            batch.set(groupDocRef, { ...group, userIds: userIdsForGroup });
        });

        try {
            await batch.commit();
            console.log("Database seeded successfully!");
        } catch (error) {
            console.error("Error committing seed batch:", error);
        } finally {
            setLoading(false);
        }
    };
    
    // --- User Actions ---
    const addUser = async (userData: Omit<User, 'id'>) => {
        if (users.some(u => u.email === userData.email)) {
            throw new Error("Người dùng với email này đã tồn tại.");
        }
        
        console.warn("Creating user in Firestore only. They will not be able to log in without an Auth account.");

        const newUserDoc = await addDoc(collection(db, "users"), { ...userData, password: "password" });
        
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
        
        await deleteDoc(doc(db, "users", userId));

        const batch = writeBatch(db);
        groups.forEach(group => {
            if (group.userIds.includes(userId)) {
                const groupDocRef = doc(db, "groups", group.id);
                batch.update(groupDocRef, { userIds: arrayRemove(userId) });
            }
        });
        await batch.commit();

        const tasksToUpdate = query(collection(db, "tasks"), where("assigneeId", "==", userId));
        const taskSnapshot = await getDocs(tasksToUpdate);
        const taskBatch = writeBatch(db);
        taskSnapshot.forEach(taskDoc => {
            taskBatch.update(taskDoc.ref, { assigneeId: null });
        });
        await taskBatch.commit();
        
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
