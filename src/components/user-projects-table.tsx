
"use client"

import type { User, Project } from "@/lib/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "./ui/badge";
import { useMemo } from "react";
import { Button } from "./ui/button";
import { FileDown } from "lucide-react";
import * as XLSX from 'xlsx';
import { format } from 'date-fns';

interface UserProjectsTableProps {
  users: User[];
  projects: Project[];
}

interface UserProjectStats {
    userId: string;
    name: string;
    totalProjects: number;
    ongoingProjects: Project[];
    completedProjects: Project[];
}

export function UserProjectsTable({ users, projects }: UserProjectsTableProps) {
  
  const projectsMap = useMemo(() => {
    return projects.reduce((acc, p) => {
        acc[p.id] = p;
        return acc;
    }, {} as Record<string, Project>)
  }, [projects]);

  const userProjectStats: UserProjectStats[] = useMemo(() => {
    return users.map(user => {
      const userProjects = (user.projectIds || []).map(id => projectsMap[id]).filter(Boolean);
      
      const today = new Date();
      today.setHours(0,0,0,0);

      const ongoingProjects = userProjects.filter(p => !p.endDate || new Date(p.endDate) >= today);
      const completedProjects = userProjects.filter(p => p.endDate && new Date(p.endDate) < today);

      return {
        userId: user.id,
        name: user.name,
        totalProjects: userProjects.length,
        ongoingProjects,
        completedProjects,
      };
    });
  }, [users, projectsMap]);
  
  const handleExport = () => {
    const dataToExport = userProjectStats.map(stat => ({
        'Member': stat.name,
        'Total Projects': stat.totalProjects,
        'Ongoing Projects': stat.ongoingProjects.map(p => p.name).join(', '),
        'Completed Projects': stat.completedProjects.map(p => p.name).join(', '),
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Project Involvement");

    const dateString = format(new Date(), 'yyyy-MM-dd');
    XLSX.writeFile(workbook, `Project_Involvement_Report_${dateString}.xlsx`);
  };

  if (userProjectStats.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
            <CardTitle>Member Project Involvement</CardTitle>
            <CardDescription>
            Statistics on which projects members are involved in, separated by status.
            </CardDescription>
        </div>
        <Button onClick={handleExport} variant="outline" size="sm" disabled={userProjectStats.length === 0}>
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
                <TableHead className="text-center">Total Projects</TableHead>
                <TableHead>Ongoing Projects</TableHead>
                <TableHead>Completed Projects</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {userProjectStats.map((stat, index) => (
                  <TableRow key={stat.userId}>
                    <TableCell className="font-medium">{index + 1}</TableCell>
                    <TableCell className="font-medium">{stat.name}</TableCell>
                    <TableCell className="text-center">
                        <Badge variant="secondary">{stat.totalProjects}</Badge>
                    </TableCell>
                    <TableCell>
                        <div className="flex flex-wrap gap-1">
                            {stat.ongoingProjects.map(p => (
                                <Badge key={p.id} variant="outline" className="border-blue-500/50 bg-blue-500/20 text-blue-700 dark:text-blue-300">
                                    {p.name}
                                </Badge>
                            ))}
                        </div>
                    </TableCell>
                    <TableCell>
                        <div className="flex flex-wrap gap-1">
                            {stat.completedProjects.map(p => (
                                <Badge key={p.id} variant="outline" className="border-green-500/50 bg-green-500/20 text-green-700 dark:text-green-300">
                                    {p.name}
                                </Badge>
                            ))}
                        </div>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
