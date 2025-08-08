
"use client";

import { useState, useEffect, createContext, useContext, ReactNode, useCallback } from 'react';
import type { User, Project, Task, Comment } from '@/lib/types';
import { v4 as uuidv4 } from 'uuid';
import { db } from '@/lib/firebase';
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

interface DataContextType {
    loggedInUser: User | null;
    users: User[];
    projects: Project[];
    tasks: Task[];
    dataLoading: boolean;
    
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
    // dataLoading is true if auth is loading OR if we are fetching Firestore data.
    const [dataLoading, setDataLoading] = useState(true);

    useEffect(() => {
        // The main effect to orchestrate data loading based on auth state.
        if (authLoading) {
            // If Firebase Auth is still figuring out the user, we are in a loading state.
            setDataLoading(true);
            return;
        }

        if (!firebaseUser) {
            // Auth is resolved, but no user is signed in.
            // Clear all data and set loading to false. The app is ready to show the login page.
            setLoggedInUser(null);
            setUsers([]);
            setProjects([]);
            setTasks([]);
            setDataLoading(false);
            return;
        }

        // Auth is resolved, and a user is signed in.
        // Start fetching data from Firestore. Keep `dataLoading` true for now.
        setDataLoading(true);
        const usersQuery = collection(db, "users");
        const projectsQuery = collection(db, "projects");

        // Use Promise.all to wait for the initial fetch of all critical data.
        Promise.all([
            getDocs(usersQuery),
            getDocs(projectsQuery)
        ]).then(([usersSnapshot, projectsSnapshot]) => {
            const usersData = usersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
            const projectsData = projectsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
            
            setUsers(usersData);
            setProjects(projectsData);

            // Find the full user profile from our "users" collection.
            const currentUser = usersData.find(u => u.id === firebaseUser.uid);
            setLoggedInUser(currentUser || null);
            
            // All initial data is loaded, app is ready to be shown.
            setDataLoading(false); 
        }).catch(error => {
            console.error("Error fetching initial data:", error);
            setDataLoading(false); // Stop loading even if there's an error.
        });
        
        // After initial data is loaded, set up real-time listeners for live updates.
        const unsubscribeUsers = onSnapshot(usersQuery, (snapshot) => {
            const usersData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
            setUsers(usersData);
            const currentUser = usersData.find(u => u.id === firebaseUser.uid);
            setLoggedInUser(currentUser || null);
        });

        const unsubscribeProjects = onSnapshot(projectsQuery, (snapshot) => {
            const projectsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
            setProjects(projectsData);
        });

        // Return a cleanup function to unsubscribe from listeners when the user logs out.
        return () => {
            unsubscribeUsers();
            unsubscribeProjects();
        };

    }, [firebaseUser, authLoading]);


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
    
    
    // --- User Actions ---
    const addUser = async (userData: Omit<User, 'id'>) => {
        if (users.some(u => u.email === userData.email)) {
            throw new Error("Người dùng với email này đã tồn tại.");
        }
        
        const { password, ...userDataForFirestore } = userData as any;

        const finalUserData = {
            ...userDataForFirestore,
            managedProjectIds: userData.role === 'manager' ? userData.managedProjectIds : [],
        };
        
        // This is a simplified add user. In a real app, you'd use Firebase Admin SDK
        // to create a user, get their UID, and then set the doc. This client-side
        // approach assumes you are creating a doc for the currently logged-in user,
        // which might not be what you intend for an "Add User" form.
        // For this project's scope, we'll assume an admin is creating a user document
        // that will later be associated with a real Auth user.
        await addDoc(collection(db, "users"), finalUserData);
    };

    const editUser = async (userId: string, userData: Partial<Omit<User, 'id'>>) => {
        const userDocRef = doc(db, "users", userId);
        const originalUserDoc = await getDoc(userDocRef);
        if (!originalUserDoc.exists()) {
            throw new Error("User not found.");
        }
        const originalUser = originalUserDoc.data() as User;

        const batch = writeBatch(db);
        
        batch.update(userDocRef, userData);
        
        if (userData.projectIds) {
            const originalProjectIds = new Set(originalUser.projectIds || []);
            const newProjectIds = new Set(userData.projectIds || []);

            projects.forEach(project => {
                const projectDocRef = doc(db, "projects", project.id);
                const wasMember = originalProjectIds.has(project.id);
                const isMember = newProjectIds.has(project.id);

                if (wasMember && !isMember) {
                    batch.update(projectDocRef, { userIds: arrayRemove(userId) });
                }
                if (!wasMember && isMember) {
                    batch.update(projectDocRef, { userIds: arrayUnion(userId) });
                }
            });
        }
        
        const allKnownProjects = await getDocs(collection(db, "projects"));
        const originalManagedIds = new Set(originalUser.managedProjectIds || []);
        const newManagedIds = new Set(userData.role === 'manager' ? (userData.managedProjectIds || []) : []);
        
        allKnownProjects.forEach(projectDoc => {
            const projectId = projectDoc.id;
            const projectRef = projectDoc.ref;
            const wasManager = originalManagedIds.has(projectId);
            const isManager = newManagedIds.has(projectId);

            if (wasManager && !isManager) {
                batch.update(projectRef, { managerIds: arrayRemove(userId) }); 
            }
            if (!wasManager && isManager) {
                batch.update(projectRef, { managerIds: arrayUnion(userId) });
            }
        });


        await batch.commit();
    };
    
    const deleteUser = async (userId: string) => {
        
        const batch = writeBatch(db);
        const userRef = doc(db, "users", userId);
        batch.delete(userRef);

        const projectsQuery = query(collection(db, "projects"), where("userIds", "array-contains", userId));
        const projectSnapshots = await getDocs(projectsQuery);
        projectSnapshots.forEach(projectDoc => {
            batch.update(projectDoc.ref, { userIds: arrayRemove(userId) });
        });
        
        const tasksToUpdate = query(collection(db, "tasks"), where("assigneeId", "==", userId));
        const taskSnapshot = await getDocs(tasksToUpdate);
        taskSnapshot.forEach(taskDoc => {
            batch.update(taskDoc.ref, { assigneeId: null });
        });
        
        await batch.commit();
        
    };

    // --- Project Actions ---
    const addProject = async (projectData: Pick<Project, 'name' | 'userIds'>, managerIds: string[]) => {
        const batch = writeBatch(db);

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
    };

    const editProject = async (projectId: string, projectData: Pick<Project, 'name' | 'userIds'>, managerIds: string[]) => {
        const batch = writeBatch(db);
        const projectRef = doc(db, "projects", projectId);

        const originalProjectDoc = await getDoc(projectRef);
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

        const allManagers = users.filter(u => u.role === 'manager');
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
    };

    const deleteProject = async (projectId: string) => {
        const batch = writeBatch(db);
        const projectRef = doc(db, "projects", projectId);

        const projectDoc = await getDoc(projectRef);
        if (!projectDoc.exists()) throw new Error("Project not found.");
        const project = projectDoc.data() as Project;

        const tasksQuery = query(collection(db, "tasks"), where("projectId", "==", projectId));
        const tasksSnapshot = await getDocs(tasksQuery);
        if(!tasksSnapshot.empty){
            throw new Error("Không thể xóa dự án vì vẫn còn công việc. Vui lòng xóa hết công việc trước.");
        }

        project.userIds.forEach(userId => {
            const userRef = doc(db, "users", userId);
            batch.update(userRef, { projectIds: arrayRemove(projectId) });
        });

        const managers = users.filter(u => u.role === 'manager' && u.managedProjectIds?.includes(projectId));
        managers.forEach(manager => {
            const managerRef = doc(db, "users", manager.id);
            batch.update(managerRef, { managedProjectIds: arrayRemove(projectId) });
        });
        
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
            dataToUpdate.dueDate = Timestamp.fromDate(new Date(taskData.dueDate));
        } else if (taskData.hasOwnProperty('dueDate')) { 
            dataToUpdate.dueDate = null;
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
        dataLoading,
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
