"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import type { Task, Priority } from "@/lib/types";
import { TaskList } from "@/components/task-list";
import { TaskForm } from "@/components/task-form";
import { TaskFilters, type FilterState } from "@/components/task-filters";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function Home() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isMounted, setIsMounted] = useState(false);
  const [filters, setFilters] = useState<FilterState>({
    keyword: "",
    status: "all",
  });

  useEffect(() => {
    try {
      const storedTasks = localStorage.getItem("tasks");
      if (storedTasks) {
        setTasks(JSON.parse(storedTasks));
      }
    } catch (error) {
      console.error("Failed to parse tasks from localStorage", error);
    }
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (isMounted) {
      localStorage.setItem("tasks", JSON.stringify(tasks));
    }
  }, [tasks, isMounted]);

  const addTask = useCallback((task: Omit<Task, 'id' | 'completed'>) => {
    setTasks(prevTasks => [
      { ...task, id: crypto.randomUUID(), completed: false },
      ...prevTasks,
    ]);
  }, []);

  const updateTask = useCallback((updatedTask: Task) => {
    setTasks(prevTasks =>
      prevTasks.map(task => (task.id === updatedTask.id ? updatedTask : task))
    );
  }, []);

  const deleteTask = useCallback((id: string) => {
    setTasks(prevTasks => prevTasks.filter(task => task.id !== id));
  }, []);

  const toggleTaskCompletion = useCallback((id: string) => {
    setTasks(prevTasks =>
      prevTasks.map(task =>
        task.id === id ? { ...task, completed: !task.completed } : task
      )
    );
  }, []);

  const filteredTasks = useMemo(() => {
    return tasks.filter(task => {
      const keywordMatch = task.text
        .toLowerCase()
        .includes(filters.keyword.toLowerCase());
      const statusMatch =
        filters.status === "all" ||
        (filters.status === "completed" && task.completed) ||
        (filters.status === "active" && !task.completed);
      return keywordMatch && statusMatch;
    });
  }, [tasks, filters]);

  if (!isMounted) {
    return (
      <div className="min-h-screen bg-background p-4 sm:p-6 md:p-8">
        <div className="mx-auto max-w-3xl">
          <Card className="shadow-lg">
            <CardHeader className="flex flex-row items-center justify-between">
              <Skeleton className="h-8 w-48" />
              <Skeleton className="h-10 w-24" />
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <Skeleton className="h-10 w-full" />
                <div className="space-y-3">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-background p-4 sm:p-6 md:p-8 font-sans">
      <div className="mx-auto max-w-3xl">
        <Card className="shadow-lg border-2 border-transparent hover:border-primary/20 transition-all duration-300">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-3xl font-bold text-primary">TaskMaestro</CardTitle>
            <TaskForm onAddTask={addTask} />
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              <TaskFilters onFilterChange={setFilters} />
              <TaskList
                tasks={filteredTasks}
                onToggleTask={toggleTaskCompletion}
                onDeleteTask={deleteTask}
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
