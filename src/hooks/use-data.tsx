
"use client";

import { useState, useEffect, createContext, useContext, ReactNode, useCallback } from 'react';
import type { User, Project, Task, Comment, Role } from '@/lib/types';
import { db } from '@/lib/firebase';
import { useAuth } from './use-auth';
import { 
    collection, 
    onSnapshot, 
    doc, 
    query,
    where,
    Timestamp,
    getDoc,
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

export function DataProvider({ children }: { children: ReactNode }) {
    const { firebaseUser, authLoading } = useAuth();
    const [loggedInUser, setLoggedInUser] = useState<User | null>(null);
    const [users, setUsers] = useState<User[]>([]);
    const [projects, setProjects] = useState<Project[]>([]);
    const [tasks, setTasks] = useState<Task[]>([]);
    const [dataLoading, setDataLoading] = useState(true);

    const fetchData = useCallback(async (currentFirebaseUser: import('firebase/auth').User | null) => {
        setDataLoading(true);
        if (!currentFirebaseUser) {
            setLoggedInUser(null);
            setUsers([]);
            setProjects([]);
            setTasks([]);
            setDataLoading(false);
            return;
        }

        try {
            const userDocRef = doc(db, 'users', currentFirebaseUser.uid);
            const userDoc = await getDoc(userDocRef);
            if (userDoc.exists()) {
                setLoggedInUser({ id: userDoc.id, ...userDoc.data() } as User);
            }
            // User creation is handled by the first login logic or admin panel now
            
        } catch (error) {
            console.error("Error fetching initial user data:", error);
            setLoggedInUser(null); // Reset on error
        } finally {
            setDataLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!authLoading) {
            fetchData(firebaseUser);
        }
    }, [firebaseUser, authLoading, fetchData]);


    useEffect(() => {
        if (!firebaseUser) {
            setUsers([]);
            setProjects([]);
            setTasks([]);
            return;
        }

        const usersUnsub = onSnapshot(collection(db, "users"), (snapshot) => {
            const usersData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
            setUsers(usersData);
            const updatedCurrentUser = usersData.find(u => u.id === firebaseUser.uid) || null;
            setLoggedInUser(updatedCurrentUser);
        });

        const projectsUnsub = onSnapshot(collection(db, "projects"), (snapshot) => {
            const projectsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
            setProjects(projectsData);
        });
        
         const tasksUnsub = onSnapshot(collection(db, "tasks"), (snapshot) => {
            const tasksData = snapshot.docs.map(doc => {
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
                } as Task
            });
            setTasks(tasksData);
        }, (error) => {
            console.error(`Error fetching all tasks:`, error);
        });

        return () => {
            usersUnsub();
            projectsUnsub();
            tasksUnsub();
        };
    }, [firebaseUser]); 


    const listenToTasks = useCallback((projectId: string | null) => {
        if (!projectId) {
            return () => {};
        }

        const tasksQuery = query(collection(db, "tasks"), where("projectId", "==", projectId));
        const unsubscribeTasks = onSnapshot(tasksQuery, (snapshot) => {
             // Global task listener handles state updates. This is just for triggering.
        }, (error) => {
            console.error(`Error fetching tasks for project ${projectId}:`, error);
        });

        return unsubscribeTasks;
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
        refreshData: () => fetchData(firebaseUser),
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

    