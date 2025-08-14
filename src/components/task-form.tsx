
"use client";

import { useState, useEffect, useMemo } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { getSuggestedDueDate } from "@/app/actions";
import { Sparkles, Loader2, Check } from "lucide-react";
import type { Task, User, Project } from "@/lib/types";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "./ui/command";
import { cn } from "@/lib/utils";
import { Badge } from "./ui/badge";
import { ScrollArea } from "./ui/scroll-area";
import dynamic from 'next/dynamic';
import "react-quill/dist/quill.snow.css";

const ReactQuill = dynamic(() => import('react-quill'), { ssr: false });


const formSchema = z.object({
  text: z.string().min(1, "Task name cannot be empty.").max(200),
  description: z.string().optional(),
  priority: z.enum(["low", "medium", "high"]),
  dueDate: z.string().nullable(),
  assigneeIds: z.array(z.string()).min(0),
  estimatedHours: z.coerce.number().min(0, "Hours must be a positive number").optional(),
});

type TaskFormValues = z.infer<typeof formSchema>;

interface TaskFormProps {
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    task: Task | null; // Null for new task, Task object for editing
    allUsersMap: Record<string, User>;
    allProjects: Project[];
    projectId: string;
    loggedInUser: User;
    onTaskCreate: (task: Omit<Task, 'id' | 'createdAt' | 'comments'>) => Promise<void>;
    onTaskUpdate: (taskId: string, task: Partial<Omit<Task, 'id' | 'createdAt' | 'comments'>>) => Promise<void>;
}

export function TaskForm({
    isOpen,
    onOpenChange,
    task,
    allUsersMap,
    allProjects,
    projectId,
    loggedInUser,
    onTaskCreate,
    onTaskUpdate,
}: TaskFormProps) {
  const [isSuggesting, setIsSuggesting] = useState(false);
  const { toast } = useToast();
  
  const isNewTask = task === null;
  const isMember = loggedInUser.role === 'member';

  const assignableUsers = useMemo(() => {
    const activeProject = allProjects.find(p => p.id === projectId);
    if (!activeProject) return [];
    return activeProject.userIds.map(id => allUsersMap[id]).filter(Boolean);
  }, [allProjects, projectId, allUsersMap]);

  const form = useForm<TaskFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      text: "",
      description: "",
      priority: "medium",
      dueDate: null,
      assigneeIds: isMember ? [loggedInUser.id] : [],
      estimatedHours: 0,
    },
  });

   useEffect(() => {
     if(isOpen){
        if (isNewTask) {
          form.reset({
            text: "",
            description: "",
            priority: "medium",
            dueDate: null,
            assigneeIds: isMember ? [loggedInUser.id] : [],
            estimatedHours: 0
          });
        } else {
          const dueDate = task.dueDate ? new Date(task.dueDate) : null;
          form.reset({
            text: task.text,
            description: task.description || "",
            priority: task.priority,
            dueDate: dueDate ? dueDate.toISOString().split('T')[0] : null,
            assigneeIds: task.assigneeIds || [],
            estimatedHours: task.estimatedHours || 0,
          });
        }
     }
  }, [isOpen, isNewTask, task, form, isMember, loggedInUser.id]);


  const handleSuggestDueDate = async () => {
    const taskDescription = form.getValues("text");
    if (!taskDescription) {
      toast({
        title: "Cannot suggest date",
        description: "Please enter a task description first.",
        variant: "destructive",
      });
      return;
    }

    setIsSuggesting(true);
    try {
      const result = await getSuggestedDueDate(taskDescription);
      if (result.error) {
        toast({ title: "Error", description: result.error, variant: "destructive" });
      } else if (result.suggestedDueDate) {
        form.setValue("dueDate", result.suggestedDueDate, { shouldValidate: true });
        toast({ title: "Success", description: "A due date has been suggested." });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred.",
        variant: "destructive",
      });
    } finally {
      setIsSuggesting(false);
    }
  };

  const onSubmit = async (data: TaskFormValues) => {
    try {
        const dueDateValue = data.dueDate && data.dueDate.trim() !== '' ? data.dueDate : null;

        if (isNewTask) {
            const newTask: Omit<Task, 'id' | 'createdAt' | 'comments'> = { 
                ...data,
                dueDate: dueDateValue,
                assigneeIds: data.assigneeIds || [],
                priority: data.priority as "low" | "medium" | "high", 
                projectId, 
                creatorId: loggedInUser.id,
                status: 'pending',
                acceptedByIds: [],
                estimatedHours: data.estimatedHours || 0,
            };
            await onTaskCreate(newTask);
            toast({ title: "Task Added", description: "The new task has been created successfully." });
        } else {
             await onTaskUpdate(task.id, {
                ...data,
                dueDate: dueDateValue,
                assigneeIds: data.assigneeIds || [],
                priority: data.priority as "low" | "medium" | "high",
                estimatedHours: data.estimatedHours || 0,
            });
            toast({ title: "Task Updated", description: "The task has been updated successfully." });
        }
        
        onOpenChange(false);

    } catch (error) {
         console.error("Error saving task:", error);
         toast({
          title: isNewTask ? "Error adding task" : "Error updating task",
          description: "Could not save the task. Please try again.",
          variant: "destructive"
        });
    }
  };

  const quillModules = {
    toolbar: [
      [{ 'header': [1, 2, 3, false] }],
      ['bold', 'italic', 'underline', 'strike'],
      [{'color': []}, {'background': []}],
      [{'list': 'ordered'}, {'list': 'bullet'}],
      ['link', 'image', 'video'],
      ['clean']
    ],
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl grid-rows-[auto_minmax(0,1fr)_auto] p-0 max-h-[90vh]">
        <DialogHeader className="p-6">
          <DialogTitle>{isNewTask ? 'Create New Task' : 'Edit Task'}</DialogTitle>
          <DialogDescription>
            {isNewTask ? 'Fill in the details to add a new task to the project.' : 'Update the information for this task.'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form id="task-form" onSubmit={form.handleSubmit(onSubmit)} className="overflow-hidden">
            <ScrollArea className="h-full px-6">
              <div className="space-y-4 pb-4">
                <FormField
                  control={form.control}
                  name="text"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Task Name</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Complete project report" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Controller
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Detailed Description</FormLabel>
                        <FormControl>
                           <ReactQuill 
                              theme="snow" 
                              modules={quillModules}
                              value={field.value}
                              onChange={field.onChange}
                           />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="priority"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Priority</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select priority level" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="low">Low</SelectItem>
                            <SelectItem value="medium">Medium</SelectItem>
                            <SelectItem value="high">High</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="estimatedHours"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Estimated Hours</FormLabel>
                        <FormControl>
                          <Input type="number" placeholder="e.g., 8" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="dueDate"
                  render={({ field }) => (
                    <FormItem className="flex-1">
                      <FormLabel>Due Date</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type="date"
                            {...field}
                            value={field.value ?? ''}
                            className="pr-10"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 text-primary hover:text-primary"
                            onClick={handleSuggestDueDate}
                            disabled={isSuggesting}
                            aria-label="Suggest Due Date"
                          >
                            {isSuggesting ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Sparkles className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="assigneeIds"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Assign To</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              className={cn(
                                "w-full justify-between h-auto",
                                !field.value && "text-muted-foreground"
                              )}
                              disabled={isMember && !isNewTask}
                            >
                              <div className="flex gap-1 flex-wrap">
                                {field.value?.map((id) => {
                                  const user = allUsersMap[id];
                                  return user ? (
                                    <Badge
                                      variant="secondary"
                                      key={id}
                                      className="mr-1"
                                    >
                                      {user.name}
                                    </Badge>
                                  ) : null;
                                })}
                                {!field.value?.length && "Select members"}
                              </div>
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                          <Command>
                            <CommandInput placeholder="Find member..." />
                            <CommandList>
                              <CommandEmpty>No members found.</CommandEmpty>
                              <CommandGroup>
                                {assignableUsers.map((user) => (
                                  <CommandItem
                                    value={user.name}
                                    key={user.id}
                                    onSelect={() => {
                                      const currentIds = field.value || [];
                                      const newIds = currentIds.includes(user.id)
                                        ? currentIds.filter(id => id !== user.id)
                                        : [...currentIds, user.id];
                                      form.setValue("assigneeIds", newIds, { shouldValidate: true });
                                    }}
                                  >
                                    <Check
                                      className={cn(
                                        "mr-2 h-4 w-4",
                                        (field.value || []).includes(user.id)
                                          ? "opacity-100"
                                          : "opacity-0"
                                      )}
                                    />
                                    <div className="flex items-center gap-2">
                                      <img src={user.avatar} alt={user.name} className="w-5 h-5 rounded-full" />
                                      <span>{user.name}</span>
                                    </div>
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </ScrollArea>
          </form>
        </Form>
        <DialogFooter className="p-6 pt-4 border-t">
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" form="task-form" className="bg-accent hover:bg-accent/90">{isNewTask ? 'Add Task' : 'Save Changes'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

    