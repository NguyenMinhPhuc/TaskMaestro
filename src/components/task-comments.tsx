
"use client";

import { useState } from 'react';
import type { Comment, Task, User } from '@/lib/types';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import { Button } from './ui/button';
import { Form, FormControl, FormField, FormItem, FormMessage } from './ui/form';
import { Input } from './ui/input';
import { Send, Heart, MessageCircleOff, Trash2, Smile, Paperclip, Link as LinkIcon, X, Sparkles, Loader2, PencilRuler, FileDown, MessageSquarePlus, Mail, FileSpreadsheet } from 'lucide-react';
import { ScrollArea } from './ui/scroll-area';
import { format, formatDistanceToNow } from 'date-fns';
import { enUS } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from './ui/alert-dialog';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import EmojiPicker, { EmojiClickData } from 'emoji-picker-react';
import { Label } from './ui/label';
import { useToast } from '@/hooks/use-toast';
import { Badge } from './ui/badge';
import { generateTaskSummary } from '@/app/actions';
import { Textarea } from './ui/textarea';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from './ui/collapsible';
import { Separator } from './ui/separator';
import { marked } from 'marked';
import * as XLSX from 'xlsx';

interface TaskCommentsProps {
    task: Task;
    assignees: User[];
    comments: Comment[];
    loggedInUser: User;
    onCommentSubmit: (commentData: Omit<Comment, 'id' | 'createdAt' | 'likes' | 'userId' | 'userName' | 'userAvatar'>) => void;
    onCommentLikeToggle: (commentId: string) => void;
    onCommentDelete: (commentId: string) => void;
    isLocked?: boolean;
}

const formSchema = z.object({
    text: z.string().min(1, { message: 'Comment cannot be empty.' }).max(2500, { message: 'Comment is too long.' }),
});

type CommentFormValues = z.infer<typeof formSchema>;

const formatCommentText = (text: string): string => {
    if (!text) return "";
    // Escape HTML to prevent XSS, then apply formatting
    const escapedText = text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

    // Highlight @mentions
    const formattedText = escapedText.replace(/@([a-zA-Z0-9\s_.-]+)/g, '<strong class="mentioned-user">@$1</strong>');

    return formattedText;
};

const DEFAULT_TEMPLATE = `**Báo cáo tóm tắt công việc: {{{task.text}}}**

- **Trạng thái**: {{{task.status}}}
- **Người thực hiện**: {{#each assignees}}{{this.name}}{{/each}}
- **Ngày hết hạn**: {{{task.dueDate}}}

**Kết quả chính & Tóm tắt thảo luận:**
[AI sẽ tạo ra một bản tóm tắt các kết quả và điểm nổi bật của cuộc thảo luận ở đây dựa trên toàn bộ đối tượng công việc]
`;


export function TaskComments({ task, assignees, comments, loggedInUser, onCommentSubmit, onCommentLikeToggle, onCommentDelete, isLocked = false }: TaskCommentsProps) {
    const { toast } = useToast();
    const [isLinkPopoverOpen, setIsLinkPopoverOpen] = useState(false);
    const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
    const [linkTitle, setLinkTitle] = useState("");
    const [linkUrl, setLinkUrl] = useState("");
    const [attachedLink, setAttachedLink] = useState<{ title: string, url: string } | null>(null);
    const [reportTemplate, setReportTemplate] = useState(DEFAULT_TEMPLATE);
    const [generatedSummary, setGeneratedSummary] = useState("");
    const [recipientEmail, setRecipientEmail] = useState("");


    const form = useForm<CommentFormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: { text: '' },
    });

    const handleGenerateSummary = async () => {
        setIsGeneratingSummary(true);
        setGeneratedSummary("");
        try {
            const result = await generateTaskSummary(task, assignees, reportTemplate || undefined);
            if (result.summaryText) {
                setGeneratedSummary(result.summaryText);
                toast({ title: "Summary Generated", description: "The summary has been generated below." });
            } else {
                toast({ title: "Error", description: result.error, variant: "destructive" });
            }
        } catch (e: any) {
            toast({ title: "Error", description: `Could not generate summary report. ${e.message}`, variant: "destructive" });
        } finally {
            setIsGeneratingSummary(false);
        }
    };
    
    const handlePostSummaryAsComment = () => {
        if (!generatedSummary) return;
        onCommentSubmit({ text: generatedSummary });
        setGeneratedSummary(""); // Clear the summary after posting
        toast({ title: "Success", description: "The summary has been posted as a comment." });
    };

    const handleDownloadSummary = () => {
        if (!generatedSummary) return;
        
        let content = `Báo cáo công việc: ${task.text}\n`;
        content += `Ngày tạo báo cáo: ${format(new Date(), 'dd/MM/yyyy HH:mm')}\n`;
        content += "========================================\n\n";
        content += generatedSummary;
        content += "\n\n========================================\n";
        content += "Các liên kết liên quan từ thảo luận:\n";
        
        const relevantLinks = comments.filter(c => c.linkUrl);
        if (relevantLinks.length > 0) {
            relevantLinks.forEach(c => {
                content += `- ${c.linkTitle}: ${c.linkUrl}\n`;
            });
        } else {
            content += "Không có liên kết nào được tìm thấy.\n";
        }

        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `report-${task.id}.txt`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const handleExportSubmissions = () => {
        const submissions = comments
            .filter(c => c.linkUrl)
            .map((c, index) => ({
                'STT': index + 1,
                'Tên thành viên': c.userName,
                'Nội dung comment': c.text,
                'Link file báo cáo': c.linkUrl,
            }));

        if (submissions.length === 0) {
            toast({ title: "No Submissions", description: "There are no comments with file links to export.", variant: "destructive" });
            return;
        }

        const worksheet = XLSX.utils.json_to_sheet(submissions);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "BaoCao");

        // Set column widths
        worksheet['!cols'] = [
            { wch: 5 }, // STT
            { wch: 25 }, // Tên thành viên
            { wch: 50 }, // Nội dung comment
            { wch: 50 }, // Link file báo cáo
        ];

        XLSX.writeFile(workbook, `report-submissions-${task.id}.xlsx`);
        toast({ title: "Export Successful", description: "The list of submissions has been downloaded." });
    };
    
    const handleSendEmail = async () => {
        if (!generatedSummary) {
            toast({ title: "No Summary", description: "Please generate a summary first.", variant: "destructive" });
            return;
        }
        if (!recipientEmail || !z.string().email().safeParse(recipientEmail).success) {
            toast({ title: "Invalid Email", description: "Please enter a valid recipient email address.", variant: "destructive" });
            return;
        }

        try {
            const htmlBody = await marked.parse(generatedSummary);
            const subject = `Báo cáo công việc: ${task.text}`;
            const mailtoLink = `mailto:${recipientEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(htmlBody)}`;
            window.location.href = mailtoLink;
        } catch (error) {
            console.error("Error creating email:", error);
            toast({ title: "Error", description: "Could not create email link.", variant: "destructive" });
        }
    };


    const handleEmojiClick = (emojiData: EmojiClickData) => {
        const currentText = form.getValues('text');
        const newText = currentText + emojiData.emoji;
        form.setValue('text', newText);
    };

    const handleAddLink = () => {
        if (!linkTitle.trim() || !linkUrl.trim()) {
            toast({ title: "Missing Information", description: "Please provide a title and a URL.", variant: "destructive" });
            return;
        }
        try {
            z.string().url().parse(linkUrl);
            setAttachedLink({ title: linkTitle, url: linkUrl });
            setLinkTitle("");
            setLinkUrl("");
            setIsLinkPopoverOpen(false);
        } catch (error) {
            toast({ title: "Invalid URL", description: "Please enter a valid URL.", variant: "destructive" });
        }
    };
    
    const removeAttachedLink = () => {
        setAttachedLink(null);
    }

    const onSubmit = (data: CommentFormValues) => {
        onCommentSubmit({
            text: data.text,
            linkTitle: attachedLink?.title,
            linkUrl: attachedLink?.url,
        });
        form.reset();
        setAttachedLink(null);
    };
    
    const sortedComments = [...comments].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return (
        <div className="space-y-4 pt-2 border-t border-dashed">
             <div className="space-y-2">
                <Collapsible>
                    <div className="flex justify-between items-center">
                        <h4 className="text-sm font-semibold text-muted-foreground">Discussion</h4>
                        <div className="flex items-center gap-2">
                             <CollapsibleTrigger asChild>
                                 <Button variant="ghost" size="sm" className="h-8 text-xs">
                                    <PencilRuler className="mr-2"/>
                                    Tùy chỉnh mẫu báo cáo
                                 </Button>
                             </CollapsibleTrigger>
                             <Button variant="outline" size="sm" onClick={handleExportSubmissions} className="h-8 text-xs">
                                <FileSpreadsheet className="mr-2"/>
                                Xuất báo cáo Excel
                            </Button>
                            <Button variant="outline" size="sm" onClick={handleGenerateSummary} disabled={isGeneratingSummary || isLocked} className="h-8 text-xs">
                                {isGeneratingSummary
                                    ? <Loader2 className="mr-2 animate-spin" />
                                    : <Sparkles className="mr-2" />
                                }
                                Generate AI Summary
                            </Button>
                        </div>
                    </div>
                     <CollapsibleContent>
                        <div className="pt-2">
                            <Textarea
                                value={reportTemplate}
                                onChange={(e) => setReportTemplate(e.target.value)}
                                className="min-h-[150px] text-xs font-mono bg-muted/50"
                            />
                        </div>
                    </CollapsibleContent>
                </Collapsible>
                
                 {isGeneratingSummary && <p className="text-sm text-muted-foreground text-center">AI is generating the summary, please wait...</p>}
                
                 {generatedSummary && (
                    <div className="space-y-2 rounded-md border bg-secondary/50 p-3">
                        <Label htmlFor="ai-summary" className="text-sm font-semibold">Generated AI Report</Label>
                        <Textarea
                            id="ai-summary"
                            value={generatedSummary}
                            onChange={(e) => setGeneratedSummary(e.target.value)}
                            className="min-h-[200px] text-sm font-mono bg-background"
                        />
                        <div className="space-y-2 pt-2">
                             <div className="flex justify-end gap-2">
                                <Button size="sm" variant="outline" onClick={handleDownloadSummary}>
                                    <FileDown className="mr-2" />
                                    Tải về file .txt
                                </Button>
                                <Button size="sm" onClick={handlePostSummaryAsComment}>
                                    <MessageSquarePlus className="mr-2" />
                                    Đăng làm bình luận
                                </Button>
                            </div>
                             <Separator />
                            <div className="flex items-center justify-end gap-2">
                                 <Input 
                                    type="email" 
                                    placeholder="recipient@example.com"
                                    className="h-9 max-w-xs"
                                    value={recipientEmail}
                                    onChange={(e) => setRecipientEmail(e.target.value)}
                                 />
                                 <Button size="sm" variant="outline" onClick={handleSendEmail}>
                                    <Mail className="mr-2"/>
                                    Gửi qua Email
                                 </Button>
                             </div>
                        </div>
                    </div>
                )}
            </div>

            <Separator />

            <ScrollArea className="h-48 pr-4">
                 <div className="space-y-4">
                    {sortedComments.length > 0 ? (
                        sortedComments.map(comment => {
                             const isOwnComment = comment.userId === loggedInUser.id;
                             const userHasLiked = comment.likes?.includes(loggedInUser.id);
                             return (
                                <div 
                                    key={comment.id} 
                                    className={cn(
                                        "flex items-start gap-3 w-full group",
                                        isOwnComment && "justify-end"
                                    )}
                                >
                                    {!isOwnComment && (
                                        <Avatar className="h-8 w-8">
                                            <AvatarImage src={comment.userAvatar} />
                                            <AvatarFallback>{comment.userName.charAt(0)}</AvatarFallback>
                                        </Avatar>
                                    )}
                                    <div className="flex-grow-0 max-w-[80%]">
                                        <div className={cn(
                                            "rounded-md px-3 py-2",
                                            isOwnComment ? "bg-accent text-accent-foreground" : "bg-secondary text-secondary-foreground"
                                        )}>
                                            <p 
                                                className="text-sm whitespace-pre-wrap"
                                                dangerouslySetInnerHTML={{ __html: formatCommentText(comment.text) }}
                                            />
                                            {comment.linkUrl && (
                                                <a href={comment.linkUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-2 rounded-md bg-background/50 px-2 py-1 text-xs font-medium hover:bg-background/80">
                                                    <LinkIcon className="h-3 w-3"/>
                                                    <span>{comment.linkTitle || comment.linkUrl}</span>
                                                </a>
                                            )}
                                        </div>
                                        <div className={cn(
                                            "px-2 pt-1 flex items-center justify-between",
                                             isOwnComment ? "flex-row-reverse" : ""
                                             )}>
                                            <div className="flex items-center gap-1">
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="h-6 w-6"
                                                    onClick={() => onCommentLikeToggle(comment.id)}
                                                    disabled={isLocked}
                                                >
                                                    <Heart className={cn("h-4 w-4 text-muted-foreground", userHasLiked && "fill-red-500 text-red-500")} />
                                                </Button>
                                                <span className="text-xs text-muted-foreground">
                                                    {comment.likes?.length || 0}
                                                </span>
                                            </div>
                                             <span className="text-xs text-muted-foreground">
                                                {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true, locale: enUS })}
                                            </span>
                                        </div>
                                    </div>
                                    {isOwnComment && (
                                        <div className="self-center flex items-center">
                                            <AlertDialog>
                                                <AlertDialogTrigger asChild>
                                                     <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-6 w-6 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                                                        disabled={isLocked}
                                                    >
                                                        <Trash2 className="h-4 w-4"/>
                                                    </Button>
                                                </AlertDialogTrigger>
                                                <AlertDialogContent>
                                                    <AlertDialogHeader>
                                                        <AlertDialogTitle>Are you sure you want to delete this comment?</AlertDialogTitle>
                                                        <AlertDialogDescription>
                                                            This action cannot be undone. Your comment will be permanently deleted.
                                                        </AlertDialogDescription>
                                                    </AlertDialogHeader>
                                                    <AlertDialogFooter>
                                                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                        <AlertDialogAction onClick={() => onCommentDelete(comment.id)} className="bg-destructive hover:bg-destructive/90">
                                                            Delete
                                                        </AlertDialogAction>
                                                    </AlertDialogFooter>
                                                </AlertDialogContent>
                                            </AlertDialog>
                                            <Avatar className="h-8 w-8">
                                                <AvatarImage src={comment.userAvatar} />
                                                <AvatarFallback>{comment.userName.charAt(0)}</AvatarFallback>
                                            </Avatar>
                                        </div>
                                    )}
                                </div>
                            )
                        })
                    ) : (
                        <p className="text-sm text-center text-muted-foreground py-4">No comments yet. Start the discussion!</p>
                    )}
                 </div>
            </ScrollArea>
             
             {isLocked ? (
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground p-4 rounded-md bg-muted">
                    <MessageCircleOff className="h-4 w-4"/>
                    <span>Discussion has been locked.</span>
                </div>
             ) : (
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="flex items-start gap-2">
                        <Avatar className="h-9 w-9 mt-1">
                            <AvatarImage src={loggedInUser.avatar} />
                            <AvatarFallback>{loggedInUser.name.charAt(0)}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 space-y-2">
                            <FormField
                                control={form.control}
                                name="text"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormControl>
                                            <div className="relative">
                                                <Input
                                                    {...field}
                                                    placeholder="Write a comment..."
                                                    autoComplete="off"
                                                    className="pr-24"
                                                />
                                                <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center">
                                                    <Popover open={isLinkPopoverOpen} onOpenChange={setIsLinkPopoverOpen}>
                                                        <PopoverTrigger asChild>
                                                            <Button type="button" size="icon" variant="ghost" className="h-8 w-8">
                                                                <Paperclip className="h-4 w-4" />
                                                            </Button>
                                                        </PopoverTrigger>
                                                        <PopoverContent>
                                                            <div className="space-y-4">
                                                                <h4 className="font-medium leading-none">Attach a link</h4>
                                                                <div className="space-y-2">
                                                                    <Label htmlFor="link-title">Title</Label>
                                                                    <Input id="link-title" value={linkTitle} onChange={(e) => setLinkTitle(e.target.value)} placeholder="e.g., Figma Mockup"/>
                                                                </div>
                                                                <div className="space-y-2">
                                                                    <Label htmlFor="link-url">URL</Label>
                                                                    <Input id="link-url" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="https://..."/>
                                                                </div>
                                                                <Button onClick={handleAddLink} className="w-full">Add Link</Button>
                                                            </div>
                                                        </PopoverContent>
                                                    </Popover>
                                                    <Popover>
                                                        <PopoverTrigger asChild>
                                                            <Button type="button" size="icon" variant="ghost" className="h-8 w-8">
                                                                <Smile className="h-4 w-4" />
                                                            </Button>
                                                        </PopoverTrigger>
                                                        <PopoverContent className="w-auto p-0 border-0">
                                                            <EmojiPicker onEmojiClick={handleEmojiClick} />
                                                        </PopoverContent>
                                                    </Popover>
                                                    <Button
                                                        type="submit"
                                                        size="icon"
                                                        variant="ghost"
                                                        className="h-8 w-8"
                                                        disabled={form.formState.isSubmitting}
                                                    >
                                                        <Send className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            </div>
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            {attachedLink && (
                                <Badge variant="secondary" className="flex items-center justify-between">
                                    <span className="truncate">{attachedLink.title}: {attachedLink.url}</span>
                                    <Button variant="ghost" size="icon" className="h-5 w-5 ml-2" onClick={removeAttachedLink}>
                                        <X className="h-3 w-3"/>
                                    </Button>
                                </Badge>
                            )}
                        </div>
                    </form>
                </Form>
            )}
        </div>
    );
}
