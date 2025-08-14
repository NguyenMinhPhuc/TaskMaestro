
"use client";

import { useState, useEffect } from 'react';
import type { Comment, User } from '@/lib/types';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import { Button } from './ui/button';
import { Form, FormControl, FormField, FormItem, FormMessage } from './ui/form';
import { Input } from './ui/input';
import { Send, Heart, MessageCircleOff, Trash2, Smile } from 'lucide-react';
import { ScrollArea } from './ui/scroll-area';
import { formatDistanceToNow } from 'date-fns';
import { enUS } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from './ui/alert-dialog';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import EmojiPicker, { EmojiClickData } from 'emoji-picker-react';

interface TaskCommentsProps {
    taskId: string;
    comments: Comment[];
    loggedInUser: User;
    commentText: string;
    onCommentTextChange: (text: string) => void;
    onCommentSubmit: (text: string) => void;
    onCommentLikeToggle: (commentId: string) => void;
    onCommentDelete: (commentId: string) => void;
    isLocked?: boolean;
}

const formSchema = z.object({
    text: z.string().min(1, { message: 'Comment cannot be empty.' }).max(500, { message: 'Comment is too long.' }),
});

type CommentFormValues = z.infer<typeof formSchema>;

export function TaskComments({ taskId, comments, loggedInUser, commentText, onCommentTextChange, onCommentSubmit, onCommentLikeToggle, onCommentDelete, isLocked = false }: TaskCommentsProps) {

    const form = useForm<CommentFormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: { text: '' },
    });
    
    useEffect(() => {
        form.setValue('text', commentText);
    }, [commentText, form]);

    const onSubmit = (data: CommentFormValues) => {
        onCommentSubmit(data.text);
        form.reset();
    };

    const handleEmojiSelect = (emojiData: EmojiClickData) => {
        const currentText = form.getValues('text');
        const newText = currentText + emojiData.emoji;
        form.setValue('text', newText);
        onCommentTextChange(newText);
    };
    
    const sortedComments = [...comments].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return (
        <div className="space-y-4 pt-2 border-t border-dashed">
            <h4 className="text-sm font-semibold text-muted-foreground">Discussion</h4>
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
                                            <p className="text-sm whitespace-pre-wrap">{comment.text}</p>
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
                        <FormField
                            control={form.control}
                            name="text"
                            render={({ field }) => (
                                <FormItem className="flex-1">
                                    <FormControl>
                                        <div className="relative">
                                            <Input
                                                {...field}
                                                placeholder="Write a comment..."
                                                autoComplete="off"
                                                className="pr-20"
                                                onChange={(e) => {
                                                    field.onChange(e);
                                                    onCommentTextChange(e.target.value);
                                                }}
                                            />
                                            <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center">
                                                <Popover>
                                                    <PopoverTrigger asChild>
                                                        <Button type="button" size="icon" variant="ghost" className="h-8 w-8">
                                                            <Smile className="h-4 w-4" />
                                                        </Button>
                                                    </PopoverTrigger>
                                                    <PopoverContent className="w-auto p-0 border-0">
                                                        <EmojiPicker onEmojiClick={handleEmojiSelect} />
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
                    </form>
                </Form>
            )}
        </div>
    );
}
