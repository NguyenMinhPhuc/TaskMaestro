
"use client"

import type { User, Project } from "@/lib/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "./ui/badge";
import { useMemo } from "react";

interface UserProjectsTableProps {
  users: User[];
  projects: Project[];
}

export function UserProjectsTable({ users, projects }: UserProjectsTableProps) {
  
  const projectsMap = useMemo(() => {
    return projects.reduce((acc, p) => {
        acc[p.id] = p;
        return acc;
    }, {} as Record<string, Project>)
  }, [projects]);

  const userProjectStats = useMemo(() => {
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

  if (userProjectStats.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Member Project Involvement</CardTitle>
        <CardDescription>
          Statistics on which projects members are involved in, separated by status.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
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
