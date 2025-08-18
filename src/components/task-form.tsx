
"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useForm, Controller, useFieldArray } from "react-hook-form";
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
import { Sparkles, Loader2, Check, Plus, Trash2, Link as LinkIcon, Bold, Italic, List, ListOrdered } from "lucide-react";
import type { Task, User, Project, LinkAttachment } from "@/lib/types";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "./ui/command";
import { cn } from "@/lib/utils";
import { Badge } from "./ui/badge";
import { ScrollArea } from "./ui/scroll-area";
import { Textarea } from "./ui/textarea";
import { v4 as uuidv4 } from 'uuid';
import { Separator } from "./ui/separator";
import { Label } from "./ui/label";


const formSchema = z.object({
  text: z.string().min(1, "Task name cannot be empty.").max(200),
  description: z.string().optional(),
  priority: z.enum(["low", "medium", "high"]),
  dueDate: z.string().nullable(),
  assigneeIds: z.array(z.string()).min(0),
  estimatedHours: z.coerce.number().min(0, "Hours must be a positive number").optional(),
  links: z.array(
    z.object({
        id: z.string(),
        title: z.string().min(1, "Link title cannot be empty."),
        url: z.string().url("Please enter a valid URL."),
    })
  ).optional(),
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
  const descriptionTextareaRef = useRef<HTMLTextAreaElement>(null);
  
  const isNewTask = task === null;
  const isMember = loggedInUser.role === 'member';
  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");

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
      links: [],
    },
  });

  const { fields: linkFields, append: appendLink, remove: removeLink } = useFieldArray({
    control: form.control,
    name: "links",
  });

  const handleAddLink = () => {
    if (linkTitle.trim() !== "" && linkUrl.trim() !== "") {
        try {
            z.string().url().parse(linkUrl); // Validate URL before adding
            appendLink({ id: uuidv4(), title: linkTitle, url: linkUrl });
            setLinkTitle("");
            setLinkUrl("");
        } catch (error) {
            toast({
                variant: "destructive",
                title: "Invalid URL",
                description: "Please enter a valid URL for the link.",
            });
        }
    } else {
        toast({
            variant: "destructive",
            title: "Missing Information",
            description: "Please provide both a title and a URL for the link.",
        });
    }
  };

   useEffect(() => {
     if(isOpen){
        if (isNewTask) {
          form.reset({
            text: "",
            description: "",
            priority: "medium",
            dueDate: null,
            assigneeIds: isMember ? [loggedInUser.id] : [],
            estimatedHours: 0,
            links: [],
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
            links: task.links || [],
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

  const applyMarkdown = (syntax: 'bold' | 'italic' | 'ul' | 'ol') => {
    const textarea = descriptionTextareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = textarea.value.substring(start, end);
    let newText = '';

    if (syntax === 'bold') {
        newText = `**${selectedText}**`;
    } else if (syntax === 'italic') {
        newText = `*${selectedText}*`;
    } else if (syntax === 'ul') {
        const lines = selectedText.split('\n');
        newText = lines.map(line => `* ${line}`).join('\n');
    } else if (syntax === 'ol') {
        const lines = selectedText.split('\n');
        newText = lines.map((line, index) => `${index + 1}. ${line}`).join('\n');
    }

    const updatedValue = textarea.value.substring(0, start) + newText + textarea.value.substring(end);
    form.setValue('description', updatedValue, { shouldValidate: true });

    // After updating, focus and set selection
    setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start, start + newText.length);
    }, 0);
  };

  const onSubmit = async (data: TaskFormValues) => {
    try {
        const dueDateValue = data.dueDate && data.dueDate.trim() !== '' ? data.dueDate : null;

        if (isNewTask) {
            const newTask: Omit<Task, 'id' | 'createdAt' | 'comments'> = { 
                ...data,
                description: data.description || "",
                dueDate: dueDateValue,
                assigneeIds: data.assigneeIds || [],
                priority: data.priority as "low" | "medium" | "high", 
                projectId, 
                creatorId: loggedInUser.id,
                status: 'pending',
                acceptedByIds: [],
                links: data.links || [],
                estimatedHours: data.estimatedHours || 0,
            };
            await onTaskCreate(newTask);
            toast({ title: "Task Added", description: "The new task has been created successfully." });
        } else {
             await onTaskUpdate(task.id, {
                ...data,
                description: data.description || "",
                dueDate: dueDateValue,
                assigneeIds: data.assigneeIds || [],
                priority: data.priority as "low" | "medium" | "high",
                links: data.links || [],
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
  
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl grid-rows-[auto_minmax(0,1fr)_auto] p-0 max-h-[90vh]">
        <DialogHeader className="p-6 pb-4">
          <DialogTitle>{isNewTask ? 'Create New Task' : 'Edit Task'}</DialogTitle>
          <DialogDescription>
            {isNewTask ? 'Fill in the details to add a new task to the project.' : 'Update the information for this task.'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form id="task-form" onSubmit={form.handleSubmit(onSubmit)} className="overflow-y-auto">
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

                <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <div className="flex justify-between items-center mb-1">
                            <FormLabel>Detailed Description</FormLabel>
                            <div className="flex items-center gap-1 rounded-md border bg-muted p-1">
                               <Button type="button" variant="ghost" size="xs" onClick={() => applyMarkdown('bold')}><Bold/></Button>
                               <Button type="button" variant="ghost" size="xs" onClick={() => applyMarkdown('italic')}><Italic/></Button>
                               <Button type="button" variant="ghost" size="xs" onClick={() => applyMarkdown('ul')}><List/></Button>
                               <Button type="button" variant="ghost" size="xs" onClick={() => applyMarkdown('ol')}><ListOrdered/></Button>
                            </div>
                        </div>
                        <FormControl>
                           <Textarea 
                              {...field}
                              ref={descriptionTextareaRef}
                              placeholder="Add a more detailed description for this task..."
                              className="min-h-[120px]"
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

                <Separator />
                
                <div>
                    <FormLabel>Link Attachments</FormLabel>
                    <div className="space-y-2 mt-2">
                        {linkFields.map((field, index) => (
                            <div key={field.id} className="flex items-center gap-2 p-2 rounded-md border">
                                <LinkIcon className="h-4 w-4 text-muted-foreground" />
                                <div className="flex-1">
                                    <p className="text-sm font-medium">{field.title}</p>
                                    <p className="text-xs text-muted-foreground truncate">{field.url}</p>
                                </div>
                                <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removeLink(index)}>
                                    <Trash2 className="h-4 w-4"/>
                                </Button>
                            </div>
                        ))}
                    </div>
                     <div className="flex items-end gap-2 mt-2">
                        <div className="flex-1 space-y-1">
                            <Label htmlFor="link-title" className="text-xs">Title</Label>
                            <Input id="link-title" placeholder="e.g. Design Mockup" value={linkTitle} onChange={(e) => setLinkTitle(e.target.value)} />
                        </div>
                        <div className="flex-1 space-y-1">
                            <Label htmlFor="link-url" className="text-xs">URL</Label>
                            <Input id="link-url" placeholder="https://..." value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} />
                        </div>
                        <Button type="button" size="sm" variant="outline" onClick={handleAddLink}><Plus className="h-4 w-4 mr-1"/>Add</Button>
                    </div>
                </div>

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
