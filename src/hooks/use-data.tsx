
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
    addProject: (projectData: Omit<Project, 'id'>, managerIds: string[]) => Promise<void>;
    editProject: (projectId: string, projectData: Omit<Project, 'id'>, managerIds: string[]) => Promise<void>;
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

        // Determine the query for projects based on user role
        let projectsQuery: Query<DocumentData> | null = null;
        if (loggedInUser.role === 'admin') {
            projectsQuery = collection(db, "projects");
        } else if (loggedInUser.projectIds || loggedInUser.managedProjectIds) {
            const projectIds = Array.from(new Set([
                ...(loggedInUser.projectIds || []), 
                ...(loggedInUser.managedProjectIds || [])
            ]));
            if (projectIds.length > 0) {
                 // Firestore 'in' query is limited to 30 items as of recent versions.
                 // We will use the user's projectIds array instead, which is more robust.
                 projectsQuery = query(collection(db, "projects"), where('userIds', 'array-contains', loggedInUser.id));
            }
        }
        
        // Listener for projects and consequently for tasks and users within those projects
        if (projectsQuery) {
            const projectsUnsubscribe = onSnapshot(projectsQuery, (projectSnapshot) => {
                const projectsData = projectSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
                setProjects(projectsData);
                
                const projectIds = projectsData.map(p => p.id);
                if (projectIds.length > 0) {
                    // --- TASKS LISTENER ---
                    // Chunk the projectIds to handle Firestore's 'in' query limit (30)
                    const projectChunks = chunkArray(projectIds, 30);
                    const taskUnsubscribers = projectChunks.map(chunk => {
                        const tasksQuery = query(collection(db, "tasks"), where("projectId", "in", chunk));
                        return onSnapshot(tasksQuery, (taskSnapshot) => {
                            const newTasks = taskSnapshot.docs.map(doc => formatTaskDoc(doc));
                            // Update state with new tasks from this chunk
                            setTasks(prevTasks => {
                                const otherTasks = prevTasks.filter(t => !chunk.includes(t.projectId));
                                return [...otherTasks, ...newTasks];
                            });
                        });
                    });
                    unsubscribes.push(...taskUnsubscribers);

                    // --- USERS LISTENER ---
                    const allUserIdsInProjects = new Set<string>();
                    projectsData.forEach(p => {
                        p.userIds.forEach(uid => allUserIdsInProjects.add(uid));
                    });
                    allUserIdsInProjects.add(loggedInUser.id);
                    
                    const userChunks = chunkArray(Array.from(allUserIdsInProjects), 30);
                    const userUnsubscribers = userChunks.map(chunk => {
                        const usersQuery = query(collection(db, "users"), where('id', 'in', chunk));
                        return onSnapshot(usersQuery, (userSnapshot) => {
                             const newUsers = userSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
                             setUsers(prevUsers => {
                                const otherUsers = prevUsers.filter(u => !chunk.includes(u.id));
                                return [...otherUsers, ...newUsers];
                             });
                        });
                    });
                    unsubscribes.push(...userUnsubscribers);

                } else {
                    setTasks([]);
                    setUsers([loggedInUser]);
                }

            }, (error) => console.error("Error fetching projects:", error));
            
            unsubscribes.push(projectsUnsubscribe);
        } else {
             // User is not an admin and is not part of any project
            setProjects([]);
            setTasks([]);
            setUsers([loggedInUser]);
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
    
    const addProject = async (projectData: Omit<Project, 'id'>, managerIds: string[]) => {
        await addProjectInFirestore(projectData, managerIds);
    };

    const editProject = async (projectId: string, projectData: Omit<Project, 'id'>, managerIds: string[]) => {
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

    