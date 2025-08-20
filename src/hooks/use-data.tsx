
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
    getDocs,
    writeBatch,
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
            return;
        };

        let projectsUnsubscribe = () => {};
        let tasksUnsubscribe = () => {};
        let usersUnsubscribe = () => {};

        const projectIdsToListen = new Set([
            ...(loggedInUser.projectIds || []),
            ...(loggedInUser.managedProjectIds || []),
        ]);

        if (loggedInUser.role === 'admin') {
            // Admin sees all projects
            const projectsQuery = collection(db, "projects");
            projectsUnsubscribe = onSnapshot(projectsQuery, (snapshot) => {
                const projectsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
                setProjects(projectsData);
            });

            // Admin sees all tasks
            const tasksQuery = collection(db, "tasks");
            tasksUnsubscribe = onSnapshot(tasksQuery, (taskSnapshot) => {
                 setTasks(taskSnapshot.docs.map(doc => formatTaskDoc(doc)));
            });

            // Admin sees all users
            const usersQuery = collection(db, "users");
            usersUnsubscribe = onSnapshot(usersQuery, (userSnapshot) => {
                 setUsers(userSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User)));
            });

        } else if (projectIdsToListen.size > 0) {
             const projectIdsArray = Array.from(projectIdsToListen);

            // Fetch projects the user is part of (member or manager)
             const projectsQuery = query(collection(db, "projects"), where('id', 'in', projectIdsArray));
             projectsUnsubscribe = onSnapshot(projectsQuery, (projectSnapshot) => {
                const projectsData = projectSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
                setProjects(projectsData);

                const allVisibleUserIds = new Set<string>();
                projectsData.forEach(p => {
                    (p.userIds || []).forEach(uid => allVisibleUserIds.add(uid));
                });
                allVisibleUserIds.add(loggedInUser.id);

                if (allVisibleUserIds.size > 0) {
                    const userIdsArray = Array.from(allVisibleUserIds);
                    const userChunks: string[][] = [];
                    for (let i = 0; i < userIdsArray.length; i += 30) {
                        userChunks.push(userIdsArray.slice(i, i + 30));
                    }

                    const userPromises = userChunks.map(chunk => getDocs(query(collection(db, "users"), where("id", "in", chunk))));
                    Promise.all(userPromises).then(userSnapshots => {
                        const usersData = userSnapshots.flatMap(snap => snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as User)));
                        setUsers(usersData);
                    });
                } else {
                    setUsers([loggedInUser]);
                }
             });

            // Fetch tasks for those projects
             const tasksQuery = query(collection(db, "tasks"), where("projectId", "in", projectIdsArray));
             tasksUnsubscribe = onSnapshot(tasksQuery, (taskSnapshot) => {
                setTasks(taskSnapshot.docs.map(doc => formatTaskDoc(doc)));
            });
        } else {
             // User is not an admin and is not part of any project
            setProjects([]);
            setTasks([]);
            setUsers([loggedInUser]);
        }


        return () => {
            projectsUnsubscribe();
            tasksUnsubscribe();
            usersUnsubscribe();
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
