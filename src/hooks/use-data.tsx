
"use client";

import { useState, useEffect, createContext, useContext, ReactNode, useCallback } from 'react';
import type { User, Project, Task, Comment } from '@/lib/types';
import { db } from '@/lib/firebase';
import { useAuth } from './use-auth';
import { 
    collection, 
    onSnapshot, 
    doc, 
    query,
    where,
    Timestamp,
    getDocs,
    Query,
    DocumentData,
} from 'firebase/firestore';
import {
    createUser,
    createUsersFromExcel,
    editUserInFirestore,
    updateUserPassword,
    deleteUserInFirestore,
    addProjectInFirestore,
    editProjectInFirestore,
    deleteProjectInFirestore,
    addTaskInFirestore,
    editTaskInFirestore,
    deleteTaskInFirestore,
    addCommentToTaskInFirestore,
    deleteCommentFromTaskInFirestore,
    acceptTaskInFirestore,
    toggleCommentLikeInFirestore,
    confirmTaskOverdueInFirestore,
    addUsersToProjectInFirestore,
} from '@/app/actions';


interface DataContextType {
    loggedInUser: User | null;
    users: User[];
    projects: Project[];
    tasks: Task[];
    dataLoading: boolean;
    refreshData: () => void;
    
    // User actions
    addUser: (userData: Omit<User, 'projectIds' | 'managedProjectIds' | 'id'>) => Promise<{ success: boolean; error?: string }>;
    createUsersFromExcel: (usersData: Omit<User, 'projectIds' | 'managedProjectIds' | 'id'>[]) => Promise<{ success: boolean; results: { email: string, success: boolean, error?: string }[] }>;
    editUser: (userId: string, userData: Partial<Omit<User, 'id'>>) => Promise<void>;
    addUsersToProject: (userIds: string[], projectId: string) => Promise<void>;
    updateUserPassword: (userId: string, newPassword: string) => Promise<{ success: boolean; error?: string }>;
    deleteUser: (userId: string) => Promise<void>;
    
    // Project actions
    addProject: (projectData: Omit<Project, 'id' | 'managerIds'>, managerIds: string[]) => Promise<void>;
    editProject: (projectId: string, projectData: Omit<Project, 'id' | 'managerIds'>, managerIds: string[]) => Promise<void>;
    deleteProject: (projectId: string) => Promise<void>;

    // Task actions
    addTask: (taskData: Omit<Task, 'id' | 'createdAt' | 'comments'>) => Promise<void>;
    editTask: (taskId: string, taskData: Partial<Omit<Task, 'id'| 'createdAt' | 'comments'>>) => Promise<void>;
    deleteTask: (taskId: string) => Promise<void>;
    addCommentToTask: (taskId: string, commentData: Omit<Comment, 'id' | 'createdAt' | 'likes'>) => Promise<void>;
    deleteComment: (taskId: string, commentId: string) => Promise<void>;
    toggleCommentLike: (taskId: string, commentId: string) => Promise<void>;
    acceptTask: (taskId: string) => Promise<void>;
    confirmTaskOverdue: (taskId: string) => Promise<void>;
    listenToTasks: (projectId: string | null) => () => void;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

// Helper function to split an array into chunks of a specific size
function chunkArray<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}


export function DataProvider({ children }: { children: ReactNode }) {
    const { firebaseUser, authLoading } = useAuth();
    const [loggedInUser, setLoggedInUser] = useState<User | null>(null);
    const [users, setUsers] = useState<User[]>([]);
    const [projects, setProjects] = useState<Project[]>([]);
    const [tasks, setTasks] = useState<Task[]>([]);
    const [dataLoading, setDataLoading] = useState(true);

    const refreshData = useCallback(async () => {
        // This function can be built out to force-refresh data if needed.
        // For now, onSnapshot provides real-time updates automatically.
        console.log("Refreshing data...");
    }, []);

    useEffect(() => {
        if (authLoading) {
            setDataLoading(true);
            return;
        }

        if (!firebaseUser) {
            setLoggedInUser(null);
            setUsers([]);
            setProjects([]);
            setTasks([]);
            setDataLoading(false);
            return;
        }

        // Listener for the logged-in user's own data
        const userDocRef = doc(db, 'users', firebaseUser.uid);
        const userUnsubscribe = onSnapshot(userDocRef, (doc) => {
            if (doc.exists()) {
                const userData = { id: doc.id, ...doc.data() } as User;
                setLoggedInUser(userData);
            } else {
                setLoggedInUser(null);
            }
            setDataLoading(false);
        }, (error) => {
            console.error("Error fetching logged in user:", error);
            setLoggedInUser(null);
            setDataLoading(false);
        });

        return () => userUnsubscribe();
    }, [firebaseUser, authLoading]);

    useEffect(() => {
        if (!loggedInUser) {
            setProjects([]);
            setTasks([]);
            setUsers([]);
            return () => {}; // Return an empty unsubscribe function
        };

        const unsubscribes: (() => void)[] = [];

        // Define a function to process project snapshots and set up subsequent listeners
        const setupListenersForProjects = (projectSnapshots: DocumentData[]) => {
            const projectsData = projectSnapshots.map(doc => ({ id: doc.id, ...doc.data() } as Project));
            setProjects(projectsData);
            
            const projectIds = projectsData.map(p => p.id);

            // Cleanup previous tasks and users listeners to avoid stale data
            // This is handled by the main useEffect cleanup function.
            
            if (projectIds.length > 0) {
                // --- TASKS LISTENER ---
                const taskChunks = chunkArray(projectIds, 30);
                taskChunks.forEach(chunk => {
                    const tasksQuery = query(collection(db, "tasks"), where("projectId", "in", chunk));
                    const tasksUnsubscribe = onSnapshot(tasksQuery, (taskSnapshot) => {
                        const newTasks = taskSnapshot.docs.map(formatTaskDoc);
                        setTasks(prevTasks => {
                            const otherTasks = prevTasks.filter(t => !chunk.includes(t.projectId));
                            return [...otherTasks, ...newTasks];
                        });
                    });
                    unsubscribes.push(tasksUnsubscribe);
                });

                // --- USERS LISTENER ---
                const allUserIdsInProjects = new Set<string>();
                projectsData.forEach(p => {
                    p.userIds.forEach(uid => allUserIdsInProjects.add(uid));
                });
                allUserIdsInProjects.add(loggedInUser.id);
                
                const userChunks = chunkArray(Array.from(allUserIdsInProjects), 30);
                userChunks.forEach(chunk => {
                    const usersQuery = query(collection(db, "users"), where('id', 'in', chunk));
                    const usersUnsubscribe = onSnapshot(usersQuery, (userSnapshot) => {
                         const newUsers = userSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
                         setUsers(prevUsers => {
                            const uniqueUsers = new Map<string, User>();
                            [...prevUsers.filter(u => !chunk.includes(u.id)), ...newUsers].forEach(u => uniqueUsers.set(u.id, u));
                            return Array.from(uniqueUsers.values());
                         });
                    });
                    unsubscribes.push(usersUnsubscribe);
                });
            } else {
                setTasks([]);
                setUsers([loggedInUser]);
            }
        };

        if (loggedInUser.role === 'admin') {
            const projectsQuery = collection(db, "projects");
            const projectsUnsubscribe = onSnapshot(projectsQuery, (snapshot) => setupListenersForProjects(snapshot.docs), (error) => console.error("Admin projects listener error:", error));
            unsubscribes.push(projectsUnsubscribe);

            // Admin also needs to listen to all users
            const usersUnsubscribe = onSnapshot(collection(db, "users"), (snapshot) => {
                setUsers(snapshot.docs.map(d => ({id: d.id, ...d.data()}) as User));
            }, (error) => console.error("Admin users listener error:", error));
            unsubscribes.push(usersUnsubscribe);

        } else {
            // For Manager and Member
            const memberProjectsQuery = query(collection(db, "projects"), where('userIds', 'array-contains', loggedInUser.id));
            const memberProjectsUnsubscribe = onSnapshot(memberProjectsQuery, async (memberSnapshot) => {
                let allProjectsMap = new Map<string, DocumentData>();
                memberSnapshot.docs.forEach(doc => allProjectsMap.set(doc.id, doc));

                if (loggedInUser.role === 'manager') {
                    const managerProjectsQuery = query(collection(db, "projects"), where('managerIds', 'array-contains', loggedInUser.id));
                    try {
                        const managerSnapshot = await getDocs(managerProjectsQuery);
                        managerSnapshot.docs.forEach(doc => allProjectsMap.set(doc.id, doc));
                    } catch (error) {
                         console.error("Manager projects fetch error:", error);
                    }
                }
                
                setupListenersForProjects(Array.from(allProjectsMap.values()));

            }, (error) => console.error("Member/Manager projects listener error:", error));
            unsubscribes.push(memberProjectsUnsubscribe);
        }

        return () => {
            unsubscribes.forEach(unsub => unsub());
        };

    }, [loggedInUser]);

    const formatTaskDoc = (doc: any): Task => {
        const data = doc.data();
        return {
            id: doc.id,
            ...data,
            createdAt: (data.createdAt as Timestamp)?.toDate().toISOString(),
            dueDate: data.dueDate ? (data.dueDate as Timestamp)?.toDate().toISOString() : null,
            comments: data.comments?.map((c: any) => ({
                ...c,
                createdAt: c.createdAt instanceof Timestamp ? c.createdAt.toDate().toISOString() : c.createdAt
            })) || [],
            links: data.links || [],
        } as Task;
    };
    
    // This is now a legacy function, onSnapshot in the main useEffect handles real-time updates.
    // Kept for compatibility with existing component calls.
    const listenToTasks = useCallback((projectId: string | null) => {
        return () => {};
    }, []);
    
    
    // --- Data Manipulation Functions ---
    const addUser = async (userData: Omit<User, 'projectIds' | 'managedProjectIds' | 'id'>) => {
        return createUser(userData);
    };

    const editUser = async (userId: string, userData: Partial<Omit<User, 'id'>>) => {
        await editUserInFirestore(userId, userData);
    };

    const addUsersToProject = async (userIds: string[], projectId: string) => {
        await addUsersToProjectInFirestore(userIds, projectId);
    }

    const deleteUser = async (userId: string) => {
        await deleteUserInFirestore(userId);
    };
    
    const addProject = async (projectData: Omit<Project, 'id' | 'managerIds'>, managerIds: string[]) => {
        await addProjectInFirestore(projectData, managerIds);
    };

    const editProject = async (projectId: string, projectData: Omit<Project, 'id' | 'managerIds'>, managerIds: string[]) => {
        await editProjectInFirestore(projectId, projectData, managerIds);
    };

    const deleteProject = async (projectId: string) => {
        await deleteProjectInFirestore(projectId);
    };
    
    const addTask = async (taskData: Omit<Task, 'id' | 'createdAt' | 'comments'>) => {
        await addTaskInFirestore(taskData);
    };

    const editTask = async (taskId: string, taskData: Partial<Omit<Task, 'id' | 'createdAt' | 'comments'>>) => {
        await editTaskInFirestore(taskId, taskData);
    };

    const deleteTask = async (taskId: string) => {
        await deleteTaskInFirestore(taskId);
    };
    
    const addCommentToTask = async (taskId: string, commentData: Omit<Comment, 'id' | 'createdAt' | 'likes'>) => {
       if (!loggedInUser) return;
        await addCommentToTaskInFirestore(taskId, {
            ...commentData,
            userId: loggedInUser.id,
            userName: loggedInUser.name,
            userAvatar: loggedInUser.avatar,
        });
    };

    const deleteComment = async (taskId: string, commentId: string) => {
        await deleteCommentFromTaskInFirestore(taskId, commentId);
    };
    
    const acceptTask = async (taskId: string) => {
        if (!loggedInUser) return;
        await acceptTaskInFirestore(taskId, loggedInUser.id);
    };

    const toggleCommentLike = async (taskId: string, commentId: string) => {
        if (!loggedInUser) return;
        await toggleCommentLikeInFirestore(taskId, commentId, loggedInUser.id);
    };

    const confirmTaskOverdue = async (taskId: string) => {
        await confirmTaskOverdueInFirestore(taskId);
    };

    const value = { 
        loggedInUser,
        users, 
        projects, 
        tasks,
        dataLoading,
        refreshData,
        addUser,
        createUsersFromExcel,
        editUser,
        addUsersToProject,
        updateUserPassword,
        deleteUser,
        addProject,
        editProject,
        deleteProject,
        addTask,
        editTask,
        deleteTask,
        addCommentToTask,
        deleteComment,
        toggleCommentLike,
        acceptTask,
        confirmTaskOverdue,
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
