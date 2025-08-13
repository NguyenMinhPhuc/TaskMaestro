
"use client"

import type { UserStats } from "@/app/dashboard/page";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableCaption, TableFooter } from "@/components/ui/table"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "./ui/badge";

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

  return (
    <Card>
      <CardHeader>
        <CardTitle>Bảng thống kê chi tiết</CardTitle>
        <CardDescription>
          Bảng thống kê chi tiết số lượng công việc theo trạng thái của từng thành viên.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px]">STT</TableHead>
                <TableHead>Thành viên</TableHead>
                <TableHead className="text-center">Chờ</TableHead>
                <TableHead className="text-center">Đang làm</TableHead>
                <TableHead className="text-center">Hoàn thành</TableHead>
                <TableHead className="text-center">Trễ Hạn</TableHead>
                <TableHead className="text-center">Tổng cộng</TableHead>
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
                    <TableCell colSpan={2} className="font-bold">Tổng cộng</TableCell>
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
