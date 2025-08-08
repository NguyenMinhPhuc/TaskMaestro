
"use client";

import { useState, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { getSuggestedDueDate } from "@/app/actions";
import { Plus, Sparkles, Loader2, X, Check } from "lucide-react";
import type { Task, User, Project } from "@/lib/types";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "./ui/command";
import { cn } from "@/lib/utils";
import { Badge } from "./ui/badge";

const formSchema = z.object({
  text: z.string().min(1, "Task description cannot be empty.").max(200),
  priority: z.enum(["low", "medium", "high"]),
  dueDate: z.string().nullable(),
  assigneeIds: z.array(z.string()).min(0),
});

type TaskFormValues = z.infer<typeof formSchema>;

interface TaskFormProps {
  allUsersMap: Record<string, User>;
  allProjects: Project[];
  projectId: string;
  loggedInUser: User;
  onTaskCreate: (task: Omit<Task, 'id' | 'createdAt' | 'comments'>) => Promise<void>;
}

export function TaskForm({ allUsersMap, allProjects, projectId, loggedInUser, onTaskCreate }: TaskFormProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const { toast } = useToast();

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
      priority: "medium",
      dueDate: null,
      assigneeIds: isMember ? [loggedInUser.id] : [],
    },
  });

   useEffect(() => {
    if (isMember) {
      form.setValue('assigneeIds', [loggedInUser.id]);
    }
  }, [isMember, loggedInUser.id, form]);

  const handleSuggestDueDate = async () => {
    const taskDescription = form.getValues("text");
    if (!taskDescription) {
      toast({
        title: "Cannot Suggest Date",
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
        const newTask: Omit<Task, 'id' | 'createdAt' | 'comments'> = { 
            ...data,
            assigneeIds: data.assigneeIds || [],
            priority: data.priority as "low" | "medium" | "high", 
            projectId, 
            creatorId: loggedInUser.id,
            status: 'pending',
        };
        await onTaskCreate(newTask);
        
        form.reset({
          text: "",
          priority: "medium",
          dueDate: null,
          assigneeIds: isMember ? [loggedInUser.id] : [],
        });
        setIsOpen(false);
        toast({
          title: "Task Added",
          description: "Your new task has been successfully created.",
        });

    } catch (error) {
         console.error("Error adding task:", error);
         toast({
          title: "Error adding task",
          description: "Could not create the new task. Please try again.",
          variant: "destructive"
        });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Thêm công việc
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>Tạo công việc mới</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="text"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Mô tả công việc</FormLabel>
                  <FormControl>
                    <Textarea placeholder="e.g., Finalize the project report" {...field} />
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
                    <FormLabel>Ưu tiên</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Chọn mức độ ưu tiên" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="low">Thấp</SelectItem>
                        <SelectItem value="medium">Vừa</SelectItem>
                        <SelectItem value="high">Cao</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="dueDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Ngày hết hạn</FormLabel>
                    <div className="relative">
                      <FormControl>
                        <Input 
                          type="date"
                          {...field}
                          value={field.value ?? ""}
                          className="pr-10"
                        />
                      </FormControl>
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
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
             <FormField
                control={form.control}
                name="assigneeIds"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Giao cho</FormLabel>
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
                                    disabled={isMember}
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
                                        {!field.value?.length && "Chọn thành viên"}
                                    </div>
                                </Button>
                            </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                           <Command>
                                <CommandInput placeholder="Tìm thành viên..."/>
                                <CommandList>
                                <CommandEmpty>Không tìm thấy thành viên nào.</CommandEmpty>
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
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="secondary">Hủy</Button>
              </DialogClose>
              <Button type="submit" className="bg-accent hover:bg-accent/90">Thêm công việc</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
