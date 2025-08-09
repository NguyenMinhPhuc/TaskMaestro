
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
    writeBatch,
    getFirestore,
    arrayUnion,
    arrayRemove,
    updateDoc,
    runTransaction,
    deleteDoc,
    setDoc,
    getDocs,
} from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';


interface DataContextType {
    loggedInUser: User | null;
    users: User[];
    projects: Project[];
    tasks: Task[];
    dataLoading: boolean;
    refreshData: () => void;
    
    // User actions
    editUser: (userId: string, userData: Partial<Omit<User, 'id'>>) => Promise<void>;
    
    // Project actions
    addProject: (projectData: Pick<Project, 'name' | 'userIds'>, managerIds: string[]) => Promise<void>;
    editProject: (projectId: string, projectData: Pick<Project, 'name' | 'userIds'>, managerIds: string[]) => Promise<void>;
    deleteProject: (projectId: string) => Promise<void>;

    // Task actions
    addTask: (taskData: Omit<Task, 'id' | 'createdAt' | 'comments'>) => Promise<void>;
    editTask: (taskId: string, taskData: Partial<Omit<Task, 'id'| 'createdAt' | 'comments'>>) => Promise<void>;
    deleteTask: (taskId: string) => Promise<void>;
    addCommentToTask: (taskId: string, commentData: Omit<Comment, 'id' | 'createdAt' | 'likes'>) => Promise<void>;
    toggleCommentLike: (taskId: string, commentId: string) => Promise<void>;
    acceptTask: (taskId: string) => Promise<void>;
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
                    })) || []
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
    const editUser = async (userId: string, userData: Partial<Omit<User, 'id'>>) => {
        const userDocRef = doc(db, "users", userId);
        const originalUserDoc = await getDoc(userDocRef);
        if (!originalUserDoc.exists()) {
            throw new Error("User not found.");
        }
        const originalUser = originalUserDoc.data() as User;
    
        const batch = writeBatch(db);
    
        batch.update(userDocRef, userData);
    
        // Handle project membership changes
        const originalProjectIds = new Set(originalUser.projectIds || []);
        const newProjectIds = new Set(userData.projectIds || []);
        const allProjectIdsInvolved = new Set([...originalProjectIds, ...newProjectIds]);
    
        allProjectIdsInvolved.forEach(projectId => {
            const projectRef = doc(db, "projects", projectId);
            const wasMember = originalProjectIds.has(projectId);
            const isMember = newProjectIds.has(projectId);
    
            if (wasMember && !isMember) {
                batch.update(projectRef, { userIds: arrayRemove(userId) });
            } else if (!wasMember && isMember) {
                batch.update(projectRef, { userIds: arrayUnion(userId) });
            }
        });
    
        await batch.commit();
    };
    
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
    
        // Update project details
        batch.update(projectRef, { name: projectData.name, userIds: projectData.userIds });
        
        // Update user memberships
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
    
        // Update manager assignments
        const allManagersQuery = query(collection(db, "users"), where("role", "==", "manager"));
        const allManagersSnapshot = await getDocs(allManagersQuery);
        const allManagers = allManagersSnapshot.docs.map(d => d.data() as User);
    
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

        // Delete all tasks in the project
        const tasksQuery = query(collection(db, "tasks"), where("projectId", "==", projectId));
        const tasksSnapshot = await getDocs(tasksQuery);
        if(!tasksSnapshot.empty){
            tasksSnapshot.forEach(taskDoc => {
                batch.delete(taskDoc.ref);
            });
        }
        
        project.userIds.forEach(userId => {
            const userRef = doc(db, "users", userId);
            batch.update(userRef, { projectIds: arrayRemove(projectId) });
        });

        const managersQuery = query(collection(db, "users"), where("role", "==", "manager"), where("managedProjectIds", "array-contains", projectId));
        const managersSnapshot = await getDocs(managersQuery);
        managersSnapshot.forEach(managerDoc => {
            const managerRef = doc(db, "users", managerDoc.id);
            batch.update(managerRef, { managedProjectIds: arrayRemove(projectId) });
        });
        
        batch.delete(projectRef);

        await batch.commit();
    };
    
    const addTask = async (taskData: Omit<Task, 'id' | 'createdAt' | 'comments'>) => {
        const newTaskRef = doc(collection(db, "tasks"));
        const newTaskPayload = {
            ...taskData,
            id: newTaskRef.id,
            description: taskData.description || "",
            dueDate: (taskData.dueDate && typeof taskData.dueDate === 'string' && taskData.dueDate.trim() !== '') ? Timestamp.fromDate(new Date(taskData.dueDate)) : null,
            createdAt: Timestamp.now(),
            comments: [],
            acceptedByIds: [],
            estimatedHours: taskData.estimatedHours || 0,
        };
        await setDoc(newTaskRef, newTaskPayload);
    };

    const editTask = async (taskId: string, taskData: Partial<Omit<Task, 'id' | 'createdAt' | 'comments'>>) => {
        const taskDocRef = doc(db, "tasks", taskId);
        const dataToUpdate: { [key: string]: any } = { ...taskData };
        
        if (taskData.hasOwnProperty('dueDate')) {
            if (taskData.dueDate && typeof taskData.dueDate === 'string' && taskData.dueDate.trim() !== '') {
                dataToUpdate.dueDate = Timestamp.fromDate(new Date(taskData.dueDate));
            } else {
                dataToUpdate.dueDate = null;
            }
        }
        
        await updateDoc(taskDocRef, dataToUpdate);
    };

    const deleteTask = async (taskId: string) => {
        const taskDocRef = doc(db, "tasks", taskId);
        await deleteDoc(taskDocRef);
    };
    
    const addCommentToTask = async (taskId: string, commentData: Omit<Comment, 'id' | 'createdAt' | 'likes'>) => {
        const taskDocRef = doc(db, "tasks", taskId);
        const newComment: Comment = {
            ...commentData,
            id: uuidv4(),
            createdAt: new Date().toISOString(),
            likes: [],
        };
        await updateDoc(taskDocRef, {
            comments: arrayUnion(newComment)
        });
    };
    
    const acceptTask = async (taskId: string) => {
        if (!loggedInUser) return;
        const taskDocRef = doc(db, "tasks", taskId);
        await updateDoc(taskDocRef, {
            acceptedByIds: arrayUnion(loggedInUser.id)
        });
    };

    const toggleCommentLike = async (taskId: string, commentId: string) => {
        if (!loggedInUser) return;
        const taskRef = doc(db, "tasks", taskId);
      
        try {
          await runTransaction(db, async (transaction) => {
            const taskDoc = await transaction.get(taskRef);
            if (!taskDoc.exists()) {
              throw "Task does not exist!";
            }
      
            const taskData = taskDoc.data() as Task;
            const comments = taskData.comments || [];
            const commentIndex = comments.findIndex(c => c.id === commentId);
      
            if (commentIndex === -1) {
              throw "Comment not found!";
            }
      
            const comment = comments[commentIndex];
            const likes = comment.likes || [];
            const userLikeIndex = likes.indexOf(loggedInUser.id);
      
            if (userLikeIndex === -1) {
              likes.push(loggedInUser.id);
            } else {
              likes.splice(userLikeIndex, 1);
            }
      
            comment.likes = likes;
            comments[commentIndex] = comment;
      
            transaction.update(taskRef, { comments: comments });
          });
        } catch (e) {
          console.error("Transaction failed: ", e);
          throw e;
        }
    };

    const value = { 
        loggedInUser,
        users, 
        projects, 
        tasks,
        dataLoading,
        refreshData: () => fetchData(firebaseUser),
        editUser,
        addProject,
        editProject,
        deleteProject,
        addTask,
        editTask,
        deleteTask,
        addCommentToTask,
        toggleCommentLike,
        acceptTask,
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
