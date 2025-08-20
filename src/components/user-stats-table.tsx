
"use client"

import type { UserStats } from "@/app/dashboard/page";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { FileDown } from "lucide-react";
import * as XLSX from 'xlsx';
import { format } from 'date-fns';

interface UserStatsTableProps {
  data: UserStats[]
}

export function UserStatsTable({ data }: UserStatsTableProps) {
  const totals = data.reduce((acc, user) => {
    acc.pending += user.tasks.pending;
    acc.inProgress += user.tasks['in-progress'];
    acc.completed += user.tasks.completed;
    acc.overdue += user.tasks.overdue;
    acc.total += user.tasks.pending + user.tasks['in-progress'] + user.tasks.completed + user.tasks.overdue;
    return acc;
  }, { pending: 0, inProgress: 0, completed: 0, overdue: 0, total: 0 });

  const handleExport = () => {
    const dataToExport = data.map(user => {
      const totalTasks = user.tasks.pending + user.tasks['in-progress'] + user.tasks.completed + user.tasks.overdue;
      return {
        'Member': user.name,
        'Pending': user.tasks.pending,
        'In Progress': user.tasks['in-progress'],
        'Completed': user.tasks.completed,
        'Overdue': user.tasks.overdue,
        'Total': totalTasks,
      };
    });

    dataToExport.push({
      'Member': 'Total',
      'Pending': totals.pending,
      'In Progress': totals.inProgress,
      'Completed': totals.completed,
      'Overdue': totals.overdue,
      'Total': totals.total,
    });

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Task Statistics");

    const dateString = format(new Date(), 'yyyy-MM-dd');
    XLSX.writeFile(workbook, `Task_Statistics_Report_${dateString}.xlsx`);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
            <CardTitle>Detailed Statistics Table</CardTitle>
            <CardDescription>
            A detailed breakdown of task counts by status for each member.
            </CardDescription>
        </div>
        <Button onClick={handleExport} variant="outline" size="sm" disabled={data.length === 0}>
            <FileDown className="mr-2 h-4 w-4"/>
            Export
        </Button>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border relative max-h-[400px] overflow-y-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-secondary z-10">
              <TableRow>
                <TableHead className="w-[50px]">#</TableHead>
                <TableHead>Member</TableHead>
                <TableHead className="text-center">Pending</TableHead>
                <TableHead className="text-center">In Progress</TableHead>
                <TableHead className="text-center">Completed</TableHead>
                <TableHead className="text-center">Overdue</TableHead>
                <TableHead className="text-center">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((user, index) => {
                const totalTasks = user.tasks.pending + user.tasks['in-progress'] + user.tasks.completed + user.tasks.overdue;
                return (
                  <TableRow key={user.userId}>
                    <TableCell className="font-medium">{index + 1}</TableCell>
                    <TableCell>{user.name}</TableCell>
                    <TableCell className="text-center">
                        <Badge variant="outline" className="border-yellow-500/50 bg-yellow-500/20 text-yellow-700 dark:text-yellow-300">
                            {user.tasks.pending}
                        </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                        <Badge variant="outline" className="border-blue-500/50 bg-blue-500/20 text-blue-700 dark:text-blue-300">
                            {user.tasks['in-progress']}
                        </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                        <Badge variant="outline" className="border-green-500/50 bg-green-500/20 text-green-700 dark:text-green-300">
                            {user.tasks.completed}
                        </Badge>
                    </TableCell>
                     <TableCell className="text-center">
                        <Badge variant="destructive">
                            {user.tasks.overdue}
                        </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                        <Badge variant="secondary">{totalTasks}</Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
            <TableFooter>
                <TableRow>
                    <TableCell colSpan={2} className="font-bold">Total</TableCell>
                    <TableCell className="text-center font-bold">{totals.pending}</TableCell>
                    <TableCell className="text-center font-bold">{totals.inProgress}</TableCell>
                    <TableCell className="text-center font-bold">{totals.completed}</TableCell>
                    <TableCell className="text-center font-bold">{totals.overdue}</TableCell>
                    <TableCell className="text-center font-bold">{totals.total}</TableCell>
                </TableRow>
            </TableFooter>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
