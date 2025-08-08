
"use client";

import { useState, useEffect, createContext, useContext, ReactNode, useCallback } from 'react';
import type { User, Group, Task, Comment } from '@/lib/types';
import { initialUsers, initialGroups } from '@/lib/data';
import { v4 as uuidv4 } from 'uuid';

const USERS_STORAGE_KEY = 'taskmaestro-data-users';
const GROUPS_STORAGE_KEY = 'taskmaestro-data-groups';
const TASKS_STORAGE_KEY = 'taskmaestro-data-tasks';

// Add email to initial users
const demoUsers = initialUsers.map(u => ({ email: `${u.username}@example.com`, ...u }));

interface DataContextType {
    users: User[];
    groups: Group[];
    tasks: Task[];
    demoUsers: User[];
    loading: boolean;
    seedData: () => void;
    refreshData: () => void;
    
    // User actions
    addUser: (userData: Omit<User, 'id'>) => void;
    editUser: (userId: string, userData: Partial<Omit<User, 'id'>>) => void;
    deleteUser: (userId: string) => void;
    
    // Task actions
    addTask: (taskData: Omit<Task, 'id' | 'createdAt' | 'comments'>) => void;
    editTask: (taskId: string, taskData: Partial<Omit<Task, 'id'| 'createdAt' | 'comments'>>) => void;
    deleteTask: (taskId: string) => void;
    addCommentToTask: (taskId: string, commentData: Omit<Comment, 'id' | 'createdAt'>) => void;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export function DataProvider({ children }: { children: ReactNode }) {
    const [users, setUsers] = useState<User[]>([]);
    const [groups, setGroups] = useState<Group[]>([]);
    const [tasks, setTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(true);

    const loadDataFromStorage = useCallback(() => {
        setLoading(true);
        try {
            const storedUsers = localStorage.getItem(USERS_STORAGE_KEY);
            const storedGroups = localStorage.getItem(GROUPS_STORAGE_KEY);
            const storedTasks = localStorage.getItem(TASKS_STORAGE_KEY);

            if (storedUsers && storedGroups && storedTasks) {
                setUsers(JSON.parse(storedUsers));
                setGroups(JSON.parse(storedGroups));
                setTasks(JSON.parse(storedTasks));
            } else {
                // If any part of the data is missing, seed it.
                seedData();
            }
        } catch (error) {
            console.error("Failed to load or parse data from localStorage", error);
            // Fallback to seeding data if there's an error
            seedData();
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadDataFromStorage();
    }, [loadDataFromStorage]);
    
    const seedData = () => {
        localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(demoUsers));
        localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(initialGroups));
        localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify([])); // Start with no tasks
        
        setUsers(demoUsers);
        setGroups(initialGroups);
        setTasks([]);
    };
    
    const refreshData = () => {
        loadDataFromStorage();
    }
    
    // --- User Actions ---
    const addUser = (userData: Omit<User, 'id'>) => {
        if (users.some(u => u.email === userData.email)) {
            throw new Error("Người dùng với email này đã tồn tại.");
        }
        
        const newUser: User = { ...userData, id: uuidv4() };
        const updatedUsers = [...users, newUser];
        setUsers(updatedUsers);
        localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updatedUsers));
        
        // Also add the new user to the selected groups
        const updatedGroups = groups.map(group => {
            if (newUser.groupIds.includes(group.id)) {
                return { ...group, userIds: [...group.userIds, newUser.id] };
            }
            return group;
        });
        setGroups(updatedGroups);
        localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(updatedGroups));
    };

    const editUser = (userId: string, userData: Partial<Omit<User, 'id'>>) => {
        let originalUser: User | undefined;
        const updatedUsers = users.map(u => {
            if (u.id === userId) {
                originalUser = u;
                return { ...u, ...userData };
            }
            return u;
        });

        if (!originalUser) throw new Error("Không tìm thấy người dùng.");

        setUsers(updatedUsers);
        localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updatedUsers));
        
        // Handle group membership changes
        const originalGroupIds = new Set(originalUser.groupIds || []);
        const newGroupIds = new Set(userData.groupIds || []);
        
        const updatedGroups = groups.map(group => {
            const wasMember = originalGroupIds.has(group.id);
            const isMember = newGroupIds.has(group.id);
            
            if (wasMember && !isMember) {
                return { ...group, userIds: group.userIds.filter(id => id !== userId) };
            }
            if (!wasMember && isMember) {
                 return { ...group, userIds: [...group.userIds, userId] };
            }
            return group;
        });
        setGroups(updatedGroups);
        localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(updatedGroups));
    };
    
    const deleteUser = (userId: string) => {
        // 1. Remove user from users array
        const updatedUsers = users.filter(u => u.id !== userId);
        setUsers(updatedUsers);
        localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updatedUsers));

        // 2. Remove user from all groups
        const updatedGroups = groups.map(g => ({
            ...g,
            userIds: g.userIds.filter(id => id !== userId),
        }));
        setGroups(updatedGroups);
        localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(updatedGroups));

        // 3. Unassign all tasks from the user
        const updatedTasks = tasks.map(t => {
            if (t.assigneeId === userId) {
                return { ...t, assigneeId: null };
            }
            return t;
        });
        setTasks(updatedTasks);
        localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(updatedTasks));
    };
    
    // --- Task Actions ---
    const addTask = (taskData: Omit<Task, 'id' | 'createdAt' | 'comments'>) => {
        const newTask: Task = { 
            ...taskData, 
            id: uuidv4(),
            createdAt: new Date().toISOString(),
            comments: [],
        };
        const updatedTasks = [...tasks, newTask];
        setTasks(updatedTasks);
        localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(updatedTasks));
    };

    const editTask = (taskId: string, taskData: Partial<Omit<Task, 'id' | 'createdAt' | 'comments'>>) => {
        const updatedTasks = tasks.map(t => t.id === taskId ? { ...t, ...taskData } : t);
        setTasks(updatedTasks);
        localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(updatedTasks));
    };

    const deleteTask = (taskId: string) => {
        const updatedTasks = tasks.filter(t => t.id !== taskId);
        setTasks(updatedTasks);
        localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(updatedTasks));
    };
    
    const addCommentToTask = (taskId: string, commentData: Omit<Comment, 'id' | 'createdAt'>) => {
        const newComment: Comment = {
            ...commentData,
            id: uuidv4(),
            createdAt: new Date().toISOString(),
        };

        const updatedTasks = tasks.map(task => {
            if (task.id === taskId) {
                return {
                    ...task,
                    comments: [...task.comments, newComment]
                };
            }
            return task;
        });

        setTasks(updatedTasks);
        localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(updatedTasks));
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
        addCommentToTask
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
