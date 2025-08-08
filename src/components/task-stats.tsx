
"use client"

import { TrendingUp } from "lucide-react"
import { Pie, PieChart, Cell, Tooltip, Legend, ResponsiveContainer } from "recharts"

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

interface TaskStatsProps {
  data: { name: string; tasks: number }[]
}

const COLORS = [
    "hsl(var(--chart-1))",
    "hsl(var(--chart-2))",
    "hsl(var(--chart-3))",
    "hsl(var(--chart-4))",
    "hsl(var(--chart-5))",
    "hsl(220, 70%, 50%)",
    "hsl(160, 60%, 45%)",
    "hsl(30, 80%, 55%)",
];


export function TaskStats({ data }: TaskStatsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Phân bổ công việc thành viên</CardTitle>
        <CardDescription>Biểu đồ này thể hiện số lượng công việc được giao cho mỗi thành viên.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[300px] w-full">
            <ResponsiveContainer>
                <PieChart>
                    <Pie
                    data={data}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="tasks"
                    nameKey="name"
                    >
                    {data.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                    </Pie>
                    <Tooltip formatter={(value, name) => [`${value} tasks`, name]}/>
                    <Legend />
                </PieChart>
            </ResponsiveContainer>
        </div>
      </CardContent>
      <CardFooter>
        <div className="flex w-full items-start gap-2 text-sm">
          <div className="grid gap-2">
            <div className="flex items-center gap-2 font-medium leading-none">
              Thông tin chi tiết <TrendingUp className="h-4 w-4" />
            </div>
            <div className="flex items-center gap-2 leading-none text-muted-foreground">
              Dữ liệu được cập nhật từ danh sách công việc của bạn.
            </div>
          </div>
        </div>
      </CardFooter>
    </Card>
  )
}
