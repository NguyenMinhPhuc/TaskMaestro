"use client";

import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Search } from "lucide-react";

export interface FilterState {
  keyword: string;
  status: "all" | "active" | "completed";
}

interface TaskFiltersProps {
  onFilterChange: (filters: FilterState) => void;
}

export function TaskFilters({ onFilterChange }: TaskFiltersProps) {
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
      <Tabs defaultValue="all" className="w-full sm:w-auto" onValueChange={handleStatusChange}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="completed">Completed</TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  );
}
