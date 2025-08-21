
"use client";

import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Search, CircleDashed, Loader, CheckCircle } from "lucide-react";
import { Status } from "@/lib/types";

export interface FilterState {
  keyword: string;
  status: "all" | Status;
}

interface TaskFiltersProps {
  onFilterChange: (filters: FilterState) => void;
  counts: {
    all: number;
    pending: number;
    'in-progress': number;
    completed: number;
  };
  showStatusTabs?: boolean;
}

export function TaskFilters({ onFilterChange, counts, showStatusTabs = true }: TaskFiltersProps) {
  const handleKeywordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onFilterChange({
      keyword: e.target.value,
      status: document.querySelector('[data-state="active"]')?.getAttribute('data-value') as FilterState['status'] || 'all',
    });
  };

  const handleStatusChange = (status: string) => {
    onFilterChange({
      keyword: (document.querySelector('input[type="search"]') as HTMLInputElement)?.value || "",
      status: status as FilterState['status'],
    });
  };

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
      <div className="relative w-full sm:w-auto sm:flex-grow">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Filter tasks by keyword..."
          className="pl-10 w-full"
          onChange={handleKeywordChange}
        />
      </div>
      {showStatusTabs && (
        <Tabs defaultValue="all" className="w-full sm:w-auto" onValueChange={handleStatusChange}>
            <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="all">All ({counts.all})</TabsTrigger>
                <TabsTrigger value="pending">
                    <CircleDashed className="h-4 w-4 sm:mr-2" />
                    <span className="hidden sm:inline">Pending</span>
                    <span className="ml-1 sm:ml-0">({counts.pending})</span>
                </TabsTrigger>
                <TabsTrigger value="in-progress">
                    <Loader className="h-4 w-4 sm:mr-2" />
                     <span className="hidden sm:inline">In Progress</span>
                    <span className="ml-1 sm:ml-0">({counts['in-progress']})</span>
                </TabsTrigger>
                <TabsTrigger value="completed">
                    <CheckCircle className="h-4 w-4 sm:mr-2" />
                    <span className="hidden sm:inline">Completed</span>
                    <span className="ml-1 sm:ml-0">({counts.completed})</span>
                </TabsTrigger>
            </TabsList>
        </Tabs>
      )}
    </div>
  );
}
