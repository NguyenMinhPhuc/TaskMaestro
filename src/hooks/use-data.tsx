
"use client";

import { useState, useEffect, createContext, useContext, ReactNode, useCallback } from 'react';
import type { User, Project, Task, Comment } from '@/lib/types';
import { initialUsers, initialProjects } from '@/lib/data';
import { v4 as uuidv4 } from 'uuid';
import { db, auth } from '@/lib/firebase';
import { useAuth } from './use-auth';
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
    loggedInUser: User | null;
    users: User[];
    projects: Project[];
    tasks: Task[];
    demoUsers: User[];
    dataLoading: boolean;
    seedData: () => Promise<void>;
    refreshData: () => void;
    
    // User actions
    addUser: (userData: Omit<User, 'id'>) => Promise<void>;
    editUser: (userId: string, userData: Partial<Omit<User, 'id'>>) => Promise<void>;
    deleteUser: (userId: string) => Promise<void>;
    
    // Project actions
    addProject: (projectData: Pick<Project, 'name' | 'userIds'>, managerIds: string[]) => Promise<void>;
    editProject: (projectId: string, projectData: Pick<Project, 'name' | 'userIds'>, managerIds: string[]) => Promise<void>;
    deleteProject: (projectId: string) => Promise<void>;

    // Task actions
    addTask: (taskData: Omit<Task, 'id' | 'createdAt' | 'comments'>) => Promise<void>;
    editTask: (taskId: string, taskData: Partial<Omit<Task, 'id'| 'createdAt' | 'comments'>>) => Promise<void>;
    deleteTask: (taskId: string) => Promise<void>;
    addCommentToTask: (taskId: string, commentData: Omit<Comment, 'id' | 'createdAt'>) => Promise<void>;
    listenToTasks: (projectId: string) => () => void;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export function DataProvider({ children }: { children: ReactNode }) {
    const { firebaseUser, authLoading } = useAuth();
    const [loggedInUser, setLoggedInUser] = useState<User | null>(null);
    const [users, setUsers] = useState<User[]>([]);
    const [projects, setProjects] = useState<Project[]>([]);
    const [tasks, setTasks] = useState<Task[]>([]);
    const [firestoreLoading, setFirestoreLoading] = useState(true);

    const dataLoading = authLoading || firestoreLoading;

    // This effect handles the logic of fetching data AFTER authentication is settled.
    useEffect(() => {
        // Don't do anything if auth is still loading
        if (authLoading) {
            setFirestoreLoading(true);
            return;
        }

        // If auth is done, but there's no user, we can stop loading.
        if (!firebaseUser) {
            setLoggedInUser(null);
            setUsers([]);
            setProjects([]);
            setTasks([]);
            setFirestoreLoading(false);
            return;
        }
        
        // If we reach here, user is logged in. Start fetching data.
        setFirestoreLoading(true);

        const usersQuery = collection(db, "users");
        const projectsQuery = collection(db, "projects");

        let initialLoads = 0;
        const requiredLoads = 2; // users and projects

        const checkLoadingDone = () => {
            initialLoads++;
            if (initialLoads >= requiredLoads) {
                setFirestoreLoading(false);
            }
        }

        const unsubscribeUsers = onSnapshot(usersQuery, (snapshot) => {
            const usersData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
            setUsers(usersData);
            
            // Find the logged-in user's profile from the fresh data
            const currentUser = usersData.find(u => u.id === firebaseUser.uid);
            setLoggedInUser(currentUser || null);

            checkLoadingDone();
        }, (error) => {
            console.error("Error fetching users:", error);
            checkLoadingDone();
        });

        const unsubscribeProjects = onSnapshot(projectsQuery, (snapshot) => {
            const projectsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
            setProjects(projectsData);
            checkLoadingDone();
        }, (error) => {
            console.error("Error fetching projects:", error);
            checkLoadingDone();
        });

        // Cleanup function
        return () => {
            unsubscribeUsers();
            unsubscribeProjects();
        };

    }, [firebaseUser, authLoading]); // Rerun this whole logic when auth state changes


    const refreshData = useCallback(async () => {
        if (!firebaseUser) return;
        setFirestoreLoading(true);

        const usersQuery = collection(db, "users");
        const projectsQuery = collection(db, "projects");

        const userDocs = await getDocs(usersQuery);
        const projectDocs = await getDocs(projectsQuery);

        const usersData = userDocs.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
        const projectsData = projectDocs.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
        
        setUsers(usersData);
        setProjects(projectsData);
        
        const currentUser = usersData.find(u => u.id === firebaseUser.uid);
        setLoggedInUser(currentUser || null);
        
        setFirestoreLoading(false);
    }, [firebaseUser]);

    const listenToTasks = useCallback((projectId: string) => {
        const tasksQuery = query(collection(db, "tasks"), where("projectId", "==", projectId));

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
            console.error(`Error fetching tasks for project ${projectId}:`, error);
        });

        return unsubscribeTasks;
    }, []);
    
    const seedData = async () => {
        console.log("Checking if seeding is needed...");
        setFirestoreLoading(true);
        const usersQuerySnapshot = await getDocs(collection(db, "users"));
        if (!usersQuerySnapshot.empty) {
            console.log("Database already seeded.");
            setFirestoreLoading(false);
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
                    managedProjectIds: user.managedProjectIds || [],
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
                    setFirestoreLoading(false);
                    throw error; // Rethrow to notify the caller
                }
            }
        }
        
        // Seed projects and correctly map userIds
        initialProjects.forEach(project => {
            const projectDocRef = doc(db, "projects", project.id);
            // Map usernames to the newly created UIDs for the project's user list
            const userIdsForProject = initialUsers
                .filter(u => u.projectIds.includes(project.id))
                .map(u => seededUserIds[u.username])
                .filter(Boolean); // Filter out any undefineds if a user failed to create

            batch.set(projectDocRef, { ...project, userIds: userIdsForProject });
        });

        try {
            await batch.commit();
            console.log("Database seeded successfully!");
            // Manually trigger a data refresh to ensure components re-render with seeded data
            await refreshData();
        } catch (error) {
            console.error("Error committing seed batch:", error);
            throw new Error("Failed to write seed data to the database.");
        } finally {
           setFirestoreLoading(false);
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
                managedProjectIds: userData.role === 'manager' ? userData.managedProjectIds : [],
            };

            // 3. Create user document in Firestore and update projects in a batch
            const batch = writeBatch(db);
            const userDocRef = doc(db, "users", firebaseUid);
            batch.set(userDocRef, finalUserData);

            // Update projects
            userData.projectIds.forEach(projectId => {
                const projectDocRef = doc(db, "projects", projectId);
                batch.update(projectDocRef, { userIds: arrayUnion(firebaseUid) });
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

        const batch = writeBatch(db);
        
        // Update user document
        batch.update(userDocRef, userData);
        
        // Update project memberships if they've changed
        if (userData.projectIds) {
            const originalProjectIds = new Set(originalUser.projectIds || []);
            const newProjectIds = new Set(userData.projectIds || []);

            projects.forEach(project => {
                const wasMember = originalProjectIds.has(project.id);
                const isMember = newProjectIds.has(project.id);
                const projectDocRef = doc(db, "projects", project.id);

                if (wasMember && !isMember) {
                    batch.update(projectDocRef, { userIds: arrayRemove(userId) });
                }
                if (!wasMember && isMember) {
                    batch.update(projectDocRef, { userIds: arrayUnion(userId) });
                }
            });
        }
        await batch.commit();
    };
    
    const deleteUser = async (userId: string) => {
        // WARNING: This is a client-side delete, which is not secure for production.
        // A Cloud Function is the recommended way to handle user deletion to ensure
        // atomicity (delete from Auth, Firestore, Storage, etc., all at once).
        console.warn("This is a client-side delete, which is not secure for production. A Cloud Function is recommended.");
        
        // Delete user from Firestore
        await deleteDoc(doc(db, "users", userId));

        // Remove user from all projects they were a member of
        const batch = writeBatch(db);
        projects.forEach(project => {
            if (project.userIds.includes(userId)) {
                const projectDocRef = doc(db, "projects", project.id);
                batch.update(projectDocRef, { userIds: arrayRemove(userId) });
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

    // --- Project Actions ---
    const addProject = async (projectData: Pick<Project, 'name' | 'userIds'>, managerIds: string[]) => {
        const batch = writeBatch(db);

        // 1. Create the new project
        const newProjectRef = doc(collection(db, "projects"));
        batch.set(newProjectRef, { ...projectData, id: newProjectRef.id });

        // 2. Update each selected member to add the new project ID
        projectData.userIds.forEach(userId => {
            const userRef = doc(db, "users", userId);
            batch.update(userRef, { projectIds: arrayUnion(newProjectRef.id) });
        });

        // 3. Update each selected manager to add the new project ID to their managed list
        managerIds.forEach(managerId => {
            const managerRef = doc(db, "users", managerId);
            batch.update(managerRef, { managedProjectIds: arrayUnion(newProjectRef.id) });
        });


        await batch.commit();
    };

    const editProject = async (projectId: string, projectData: Pick<Project, 'name' | 'userIds'>, managerIds: string[]) => {
        const batch = writeBatch(db);
        const projectRef = doc(db, "projects", projectId);

        const originalProjectDoc = await getDoc(projectRef);
        if (!originalProjectDoc.exists()) throw new Error("Project not found.");
        const originalProject = originalProjectDoc.data() as Project;

        // 1. Update the project document itself
        batch.update(projectRef, projectData);
        
        // 2. Sync Memberships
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

        // 3. Sync Managers
        const managers = users.filter(u => u.role === 'manager');
        const originalManagerIds = new Set(
            managers.filter(m => m.managedProjectIds?.includes(projectId)).map(m => m.id)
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
    };

    const deleteProject = async (projectId: string) => {
        const batch = writeBatch(db);
        const projectRef = doc(db, "projects", projectId);

        // 1. Get project to find members
        const projectDoc = await getDoc(projectRef);
        if (!projectDoc.exists()) throw new Error("Project not found.");
        const project = projectDoc.data() as Project;

        // 2. Remove project ID from all its members
        project.userIds.forEach(userId => {
            const userRef = doc(db, "users", userId);
            batch.update(userRef, { projectIds: arrayRemove(projectId) });
        });

        // 3. Remove project ID from all its managers
        const managers = users.filter(u => u.role === 'manager' && u.managedProjectIds?.includes(projectId));
        managers.forEach(manager => {
            const managerRef = doc(db, "users", manager.id);
            batch.update(managerRef, { managedProjectIds: arrayRemove(projectId) });
        });
        
        // 4. Delete all tasks associated with the project
        const tasksQuery = query(collection(db, "tasks"), where("projectId", "==", projectId));
        const tasksSnapshot = await getDocs(tasksQuery);
        if(tasksSnapshot.empty && project.userIds.length === 0){
             // Safe to delete, no tasks or users are associated
        } else if (!tasksSnapshot.empty) {
            throw new Error("Không thể xóa dự án vì vẫn còn công việc. Vui lòng xóa hết công việc trước.");
        }


        // 5. Delete the project itself
        batch.delete(projectRef);

        await batch.commit();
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
        loggedInUser,
        users, 
        projects, 
        tasks,
        demoUsers, 
        dataLoading, 
        seedData, 
        refreshData,
        addUser,
        editUser,
        deleteUser,
        addProject,
        editProject,
        deleteProject,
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
