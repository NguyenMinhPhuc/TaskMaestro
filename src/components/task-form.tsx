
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
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { getSuggestedDueDate } from "@/app/ai-actions";
import { Sparkles, Loader2, Check } from "lucide-react";
import type { Task, User, Project } from "@/lib/types";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "./ui/command";
import { cn } from "@/lib/utils";
import { Badge } from "./ui/badge";
import { ScrollArea } from "./ui/scroll-area";

const formSchema = z.object({
  text: z.string().min(1, "Tên công việc không được để trống.").max(200),
  description: z.string().optional(),
  priority: z.enum(["low", "medium", "high"]),
  dueDate: z.string().nullable(),
  dueTime: z.string().optional(),
  assigneeIds: z.array(z.string()).min(0),
  estimatedHours: z.coerce.number().min(0, "Số giờ phải là số dương").optional(),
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
      dueTime: "00:00",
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
            dueTime: "00:00",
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
            dueTime: dueDate ? dueDate.toTimeString().slice(0, 5) : "00:00",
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
        title: "Không thể gợi ý ngày",
        description: "Vui lòng nhập mô tả công việc trước.",
        variant: "destructive",
      });
      return;
    }

    setIsSuggesting(true);
    try {
      const result = await getSuggestedDueDate(taskDescription);
      if (result.error) {
        toast({ title: "Lỗi", description: result.error, variant: "destructive" });
      } else if (result.suggestedDueDate) {
        form.setValue("dueDate", result.suggestedDueDate, { shouldValidate: true });
        toast({ title: "Thành công", description: "Một ngày hết hạn đã được gợi ý." });
      }
    } catch (error) {
      toast({
        title: "Lỗi",
        description: "Đã xảy ra lỗi không mong muốn.",
        variant: "destructive",
      });
    } finally {
      setIsSuggesting(false);
    }
  };

  const onSubmit = async (data: TaskFormValues) => {
    try {
        const fullDueDate = data.dueDate && data.dueDate.trim() !== '' ? `${data.dueDate}T${data.dueTime || '00:00'}:00` : null;

        if (isNewTask) {
            const newTask: Omit<Task, 'id' | 'createdAt' | 'comments'> = { 
                ...data,
                dueDate: fullDueDate,
                assigneeIds: data.assigneeIds || [],
                priority: data.priority as "low" | "medium" | "high", 
                projectId, 
                creatorId: loggedInUser.id,
                status: 'pending',
                acceptedByIds: [],
                estimatedHours: data.estimatedHours || 0,
            };
            await onTaskCreate(newTask);
            toast({ title: "Thêm công việc", description: "Công việc mới đã được tạo thành công." });
        } else {
             await onTaskUpdate(task.id, {
                ...data,
                dueDate: fullDueDate,
                assigneeIds: data.assigneeIds || [],
                priority: data.priority as "low" | "medium" | "high",
                estimatedHours: data.estimatedHours || 0,
            });
            toast({ title: "Cập nhật công việc", description: "Công việc đã được cập nhật thành công." });
        }
        
        onOpenChange(false);

    } catch (error) {
         console.error("Error saving task:", error);
         toast({
          title: isNewTask ? "Lỗi thêm công việc" : "Lỗi cập nhật công việc",
          description: "Không thể lưu công việc. Vui lòng thử lại.",
          variant: "destructive"
        });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>{isNewTask ? 'Tạo công việc mới' : 'Chỉnh sửa công việc'}</DialogTitle>
          <DialogDescription>
            {isNewTask ? 'Điền thông tin chi tiết để thêm công việc mới vào dự án.' : 'Cập nhật thông tin cho công việc này.'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
           <ScrollArea className="max-h-[60vh] p-1">
             <div className="space-y-4 p-3">
              <FormField
                control={form.control}
                name="text"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tên công việc</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., Hoàn thành báo cáo dự án" {...field} />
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
                    <FormLabel>Mô tả chi tiết</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Thêm mô tả, yêu cầu, hoặc hướng dẫn cho công việc này..." {...field} />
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
                      <Select onValueChange={field.onChange} value={field.value}>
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
                  name="estimatedHours"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Số giờ ước tính</FormLabel>
                      <FormControl>
                        <Input type="number" placeholder="e.g., 8" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
                <FormItem>
                  <FormLabel>Ngày hết hạn</FormLabel>
                  <div className="flex gap-2">
                    <FormField
                      control={form.control}
                      name="dueDate"
                      render={({ field }) => (
                        <FormItem className="flex-1">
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
                      name="dueTime"
                      render={({ field }) => (
                        <FormItem className="w-28">
                          <FormControl>
                            <Input type="time" {...field} />
                          </FormControl>
                           <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </FormItem>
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
             </div>
            </ScrollArea>
            <DialogFooter className="pt-4 pr-4">
                <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Hủy</Button>
              <Button type="submit" className="bg-accent hover:bg-accent/90">{isNewTask ? 'Thêm công việc' : 'Lưu thay đổi'}</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
