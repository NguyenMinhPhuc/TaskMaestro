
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
    collectionGroup,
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
    isSeeding: boolean;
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
    const [dataLoading, setDataLoading] = useState(true);
    const [isSeeding, setIsSeeding] = useState(false);

    // This effect handles the entire data loading and user hydration flow.
    useEffect(() => {
        // If auth state is still being determined, we are loading.
        if (authLoading) {
            setDataLoading(true);
            return;
        }

        // If auth is resolved and there's no user, we're done loading.
        if (!firebaseUser) {
            setLoggedInUser(null);
            setUsers([]);
            setProjects([]);
            setTasks([]);
            setDataLoading(false);
            return;
        }
        
        // If we have a user, start loading Firestore data.
        setDataLoading(true);

        const usersQuery = collection(db, "users");
        const projectsQuery = collection(db, "projects");

        const unsubscribeUsers = onSnapshot(usersQuery, (snapshot) => {
            const usersData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
            setUsers(usersData);
            
            // Find the full user object from Firestore that matches the auth user's UID.
            const currentUser = usersData.find(u => u.id === firebaseUser.uid);
            setLoggedInUser(currentUser || null);

            // Once we have users, we can consider the main data loaded.
            setDataLoading(false);
        }, (error) => {
            console.error("Error fetching users:", error);
            setLoggedInUser(null);
            setDataLoading(false); // Stop loading even if there's an error.
        });

        const unsubscribeProjects = onSnapshot(projectsQuery, (snapshot) => {
            const projectsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
            setProjects(projectsData);
        }, (error) => {
            console.error("Error fetching projects:", error);
        });

        // Cleanup function
        return () => {
            unsubscribeUsers();
            unsubscribeProjects();
        };

    }, [firebaseUser, authLoading]);


    const refreshData = useCallback(async () => {
        if (!firebaseUser) return;
        setDataLoading(true);

        const usersQuery = collection(db, "users");
        const projectsQuery = collection(db, "projects");

        try {
            const userDocs = await getDocs(usersQuery);
            const projectDocs = await getDocs(projectsQuery);

            const usersData = userDocs.docs.map(doc => ({ id: doc.id, ...doc.data() } as User));
            const projectsData = projectDocs.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
            
            setUsers(usersData);
            setProjects(projectsData);
            
            const currentUser = usersData.find(u => u.id === firebaseUser.uid);
            setLoggedInUser(currentUser || null);
        } catch (error) {
            console.error("Error refreshing data:", error);
        } finally {
            setDataLoading(false);
        }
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
        setIsSeeding(true);
        try {
            console.log("Checking if seeding is needed...");
            const usersQuerySnapshot = await getDocs(collection(db, "users"));
            if (!usersQuerySnapshot.empty) {
                console.log("Database already has users. Skipping seed.");
                throw new Error("Dữ liệu mẫu đã tồn tại. Vui lòng đăng nhập.");
            }
            
            console.log("Seeding database...");
            const batch = writeBatch(db);
            const seededUsersMap = new Map<string, User>(); // Maps username to full User object with new UID

            // Step 1: Create all Auth users and build a map of their new UIDs
            for (const user of demoUsers) {
                try {
                    const userCredential = await createUserWithEmailAndPassword(auth, user.email, user.password as string);
                    const firebaseUid = userCredential.user.uid;
                    
                    const { password, ...userDataForFirestore } = user;
                    const newUser: User = {
                        ...userDataForFirestore,
                        id: firebaseUid,
                        managedProjectIds: user.managedProjectIds || [],
                        projectIds: user.projectIds || [],
                    };
                    seededUsersMap.set(user.username, newUser);

                    // Add user to the batch
                    const userDocRef = doc(db, "users", firebaseUid);
                    batch.set(userDocRef, newUser);

                } catch (error: any) {
                    if (error.code === 'auth/email-already-in-use') {
                        console.warn(`Auth user ${user.email} already exists. This should not happen on a clean DB.`);
                    } else {
                        console.error(`Error creating auth user ${user.email}:`, error);
                        throw new Error("Không thể tạo người dùng mẫu trong Quản lý Xác thực.");
                    }
                }
            }
            
            // Step 2: Create projects and update userIds based on the map
            initialProjects.forEach(project => {
                const projectDocRef = doc(db, "projects", project.id);
                
                // Find all users from the original data that belong to this project
                const usernamesInProject = initialUsers
                    .filter(u => u.projectIds.includes(project.id))
                    .map(u => u.username);

                // Get the new UIDs for those users
                const userIdsForProject = usernamesInProject
                    .map(username => seededUsersMap.get(username)?.id)
                    .filter((id): id is string => !!id); // Filter out any undefined IDs

                batch.set(projectDocRef, { ...project, userIds: userIdsForProject });
            });

            // Step 3: Commit the entire batch
            await batch.commit();
            console.log("Database seeded successfully!");
            // Manually trigger a refresh to fetch the newly created data
            await refreshData();
        } catch (error) {
            console.error("Error during seeding:", error);
            // Rethrow the error so it can be caught in the component and displayed to the user
            throw error;
        } finally {
           setIsSeeding(false);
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
            const userCredential = await createUserWithEmailAndPassword(auth, userData.email, password);
            const firebaseUid = userCredential.user.uid;

            const { password: _, ...userDataForFirestore } = userData;
            
            const finalUserData = {
                ...userDataForFirestore,
                id: firebaseUid,
                managedProjectIds: userData.role === 'manager' ? userData.managedProjectIds : [],
            };

            const batch = writeBatch(db);
            const userDocRef = doc(db, "users", firebaseUid);
            batch.set(userDocRef, finalUserData);

            if (userData.projectIds) {
                userData.projectIds.forEach(projectId => {
                    const projectDocRef = doc(db, "projects", projectId);
                    batch.update(projectDocRef, { userIds: arrayUnion(firebaseUid) });
                });
            }

            await batch.commit();
            console.log(`User ${userData.email} created successfully with UID: ${firebaseUid}`);

        } catch (error: any) {
            console.error("Error creating user:", error);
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
        
        batch.update(userDocRef, userData);
        
        // Handle project membership changes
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
        
        // Handle managed project changes
        const allKnownProjects = await getDocs(collection(db, "projects"));
        const originalManagedIds = new Set(originalUser.managedProjectIds || []);
        const newManagedIds = new Set(userData.role === 'manager' ? (userData.managedProjectIds || []) : []);
        
        allKnownProjects.forEach(projectDoc => {
            const projectId = projectDoc.id;
            const projectRef = projectDoc.ref;
            const wasManager = originalManagedIds.has(projectId);
            const isManager = newManagedIds.has(projectId);

            if (wasManager && !isManager) {
                batch.update(projectRef, { managerIds: arrayRemove(userId) }); // Assuming 'managerIds' field
            }
            if (!wasManager && isManager) {
                batch.update(projectRef, { managerIds: arrayUnion(userId) });
            }
        });


        await batch.commit();
    };
    
    const deleteUser = async (userId: string) => {
        console.warn("This is a client-side delete, which is not secure for production. A Cloud Function is recommended.");
        
        const batch = writeBatch(db);
        const userRef = doc(db, "users", userId);
        batch.delete(userRef);

        // Remove user from all projects they are a member of
        const projectsQuery = query(collection(db, "projects"), where("userIds", "array-contains", userId));
        const projectSnapshots = await getDocs(projectsQuery);
        projectSnapshots.forEach(projectDoc => {
            batch.update(projectDoc.ref, { userIds: arrayRemove(userId) });
        });
        
        // Unassign all tasks assigned to the user
        const tasksToUpdate = query(collection(db, "tasks"), where("assigneeId", "==", userId));
        const taskSnapshot = await getDocs(tasksToUpdate);
        taskSnapshot.forEach(taskDoc => {
            batch.update(taskDoc.ref, { assigneeId: null });
        });
        
        await batch.commit();
        
        console.error("User deletion from Firebase Auth must be handled by a backend/Cloud Function.");
    };

    // --- Project Actions ---
    const addProject = async (projectData: Pick<Project, 'name' | 'userIds'>, managerIds: string[]) => {
        const batch = writeBatch(db);

        const newProjectRef = doc(collection(db, "projects"));
        batch.set(newProjectRef, { ...projectData, id: newProjectRef.id });

        // Add users to the project's userIds array
        projectData.userIds.forEach(userId => {
            const userRef = doc(db, "users", userId);
            batch.update(userRef, { projectIds: arrayUnion(newProjectRef.id) });
        });

        // Add the project to each manager's managedProjectIds array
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

        // Update the project name and userIds list
        batch.update(projectRef, { name: projectData.name, userIds: projectData.userIds });
        
        // Sync project membership on user documents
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

        // Sync manager status on manager user documents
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

        // Check for tasks before proceeding
        const tasksQuery = query(collection(db, "tasks"), where("projectId", "==", projectId));
        const tasksSnapshot = await getDocs(tasksQuery);
        if(!tasksSnapshot.empty){
            throw new Error("Không thể xóa dự án vì vẫn còn công việc. Vui lòng xóa hết công việc trước.");
        }

        // Remove project from user documents
        project.userIds.forEach(userId => {
            const userRef = doc(db, "users", userId);
            batch.update(userRef, { projectIds: arrayRemove(projectId) });
        });

        // Remove project from manager documents
        const managers = users.filter(u => u.role === 'manager' && u.managedProjectIds?.includes(projectId));
        managers.forEach(manager => {
            const managerRef = doc(db, "users", manager.id);
            batch.update(managerRef, { managedProjectIds: arrayRemove(projectId) });
        });
        
        // Delete the project itself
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
        } else if (taskData.hasOwnProperty('dueDate')) { // handle setting due date to null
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
        demoUsers, 
        dataLoading,
        isSeeding, 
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
