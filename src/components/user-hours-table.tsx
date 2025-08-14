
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
        <CardTitle>Work Hours Statistics</CardTitle>
        <CardDescription>
          Detailed statistics of estimated work hours for each member.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px]">#</TableHead>
                <TableHead>Member</TableHead>
                <TableHead className="text-center">Completed Hours</TableHead>
                <TableHead className="text-center">Remaining Hours</TableHead>
                <TableHead className="text-center">Total Estimated Hours</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((user, index) => (
                  <TableRow key={user.userId}>
                    <TableCell className="font-medium">{index + 1}</TableCell>
                    <TableCell>{user.name}</TableCell>
                    <TableCell className="text-center">
                        <Badge variant="outline" className="border-green-500/50 bg-green-500/20 text-green-700 dark:text-green-300">
                            {user.completedHours} hours
                        </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                        <Badge variant="outline" className="border-blue-500/50 bg-blue-500/20 text-blue-700 dark:text-blue-300">
                            {user.remainingHours} hours
                        </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                        <Badge variant="secondary">{user.totalHours} hours</Badge>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
            <TableFooter>
                <TableRow>
                    <TableCell colSpan={2} className="font-bold">Total</TableCell>
                    <TableCell className="text-center font-bold">{totals.completedHours} hours</TableCell>
                    <TableCell className="text-center font-bold">{totals.remainingHours} hours</TableCell>
                    <TableCell className="text-center font-bold">{totals.totalHours} hours</TableCell>
                </TableRow>
            </TableFooter>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

    