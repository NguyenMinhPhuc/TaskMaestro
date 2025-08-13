
"use client"

import type { UserHourStats } from "@/app/dashboard/page";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "./ui/badge";

interface UserHoursTableProps {
  data: UserHourStats[]
}

export function UserHoursTable({ data }: UserHoursTableProps) {
  const totals = data.reduce((acc, user) => {
    acc.completedHours += user.completedHours;
    acc.remainingHours += user.remainingHours;
    acc.totalHours += user.totalHours;
    return acc;
  }, { completedHours: 0, remainingHours: 0, totalHours: 0 });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Bảng thống kê giờ làm việc</CardTitle>
        <CardDescription>
          Thống kê chi tiết số giờ làm việc ước tính của từng thành viên.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px]">STT</TableHead>
                <TableHead>Thành viên</TableHead>
                <TableHead className="text-center">Giờ đã hoàn thành</TableHead>
                <TableHead className="text-center">Giờ còn lại</TableHead>
                <TableHead className="text-center">Tổng giờ ước tính</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((user, index) => (
                  <TableRow key={user.userId}>
                    <TableCell className="font-medium">{index + 1}</TableCell>
                    <TableCell>{user.name}</TableCell>
                    <TableCell className="text-center">
                        <Badge variant="outline" className="border-green-500/50 bg-green-500/20 text-green-700 dark:text-green-300">
                            {user.completedHours} giờ
                        </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                        <Badge variant="outline" className="border-blue-500/50 bg-blue-500/20 text-blue-700 dark:text-blue-300">
                            {user.remainingHours} giờ
                        </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                        <Badge variant="secondary">{user.totalHours} giờ</Badge>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
            <TableFooter>
                <TableRow>
                    <TableCell colSpan={2} className="font-bold">Tổng cộng</TableCell>
                    <TableCell className="text-center font-bold">{totals.completedHours} giờ</TableCell>
                    <TableCell className="text-center font-bold">{totals.remainingHours} giờ</TableCell>
                    <TableCell className="text-center font-bold">{totals.totalHours} giờ</TableCell>
                </TableRow>
            </TableFooter>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
