
"use client"

import { TrendingUp, CheckCircle, Loader, CircleDashed, AlertTriangle } from "lucide-react"
import { Bar, BarChart, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from "recharts"
import type { UserStats } from "@/app/dashboard/page";

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

interface TaskStatsProps {
  data: UserStats[]
}

const statusConfig = {
    pending: { label: "Chờ", color: "hsl(var(--chart-3))", icon: <CircleDashed className="h-4 w-4" /> },
    'in-progress': { label: "Đang làm", color: "hsl(var(--chart-2))", icon: <Loader className="h-4 w-4" /> },
    completed: { label: "Hoàn thành", color: "hsl(var(--chart-1))", icon: <CheckCircle className="h-4 w-4" /> },
    overdue: { label: "Trễ Hạn", color: "hsl(var(--destructive))", icon: <AlertTriangle className="h-4 w-4" /> },
};


export function TaskStats({ data }: TaskStatsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Phân bổ công việc thành viên</CardTitle>
        <CardDescription>Biểu đồ này thể hiện số lượng công việc theo trạng thái cho mỗi thành viên.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[350px] w-full">
           <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} layout="vertical" margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
                    <XAxis type="number" />
                    <YAxis dataKey="name" type="category" width={80} tick={{ fontSize: 12 }} />
                    <Tooltip
                        cursor={{ fill: 'hsla(var(--muted))' }}
                        content={({ active, payload, label }) => {
                            if (active && payload && payload.length) {
                                return (
                                <div className="rounded-lg border bg-background p-2 shadow-sm">
                                    <div className="grid grid-cols-1 gap-2">
                                        <p className="text-sm font-bold text-foreground">{label}</p>
                                        {payload.map((entry) => (
                                            <div key={entry.dataKey} className="flex items-center justify-between">
                                                <div className="flex items-center">
                                                     {statusConfig[entry.dataKey as keyof typeof statusConfig]?.icon}
                                                    <span className="ml-2 text-sm text-muted-foreground">
                                                        {statusConfig[entry.dataKey as keyof typeof statusConfig]?.label}:
                                                    </span>
                                                </div>
                                                <span className="ml-4 font-semibold">{entry.value}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                );
                            }
                            return null;
                        }}
                    />
                    <Legend />
                    <Bar dataKey="tasks.pending" stackId="a" fill={statusConfig.pending.color} name="Chờ" />
                    <Bar dataKey="tasks.in-progress" stackId="a" fill={statusConfig['in-progress'].color} name="Đang làm" />
                    <Bar dataKey="tasks.completed" stackId="a" fill={statusConfig.completed.color} name="Hoàn thành" />
                    <Bar dataKey="tasks.overdue" stackId="a" fill={statusConfig.overdue.color} name="Trễ Hạn" />
                </BarChart>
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
