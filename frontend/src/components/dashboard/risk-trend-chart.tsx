"use client";

import React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RiskTrendPoint } from "@/types/trustflow";

export function RiskTrendChart({
  data,
  badge = "Demo Data",
  description = "7-day simulated behavioral stability index across active projects",
}: {
  data: RiskTrendPoint[];
  badge?: string;
  description?: string;
}) {
  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Project DNA Stability vs. Deviation</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <Badge variant="cyan">{badge}</Badge>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <div className="h-64 w-full flex items-center justify-center text-xs text-[#94A3B8]">
            No risk predictions recorded yet — the stability trend will appear once
            prediction data exists in the database.
          </div>
        ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient id="stabilityGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#35D6F2" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#35D6F2" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="deviationGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8875FF" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#8875FF" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="rgba(148,163,184,0.1)"
                vertical={false}
              />
              <XAxis
                dataKey="day"
                stroke="#94A3B8"
                fontSize={11}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                stroke="#94A3B8"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                domain={[0, 100]}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0D1424",
                  borderColor: "rgba(255,255,255,0.1)",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "#F1F5FC",
                }}
              />
              <Area
                type="monotone"
                dataKey="stability"
                name="DNA Stability (%)"
                stroke="#35D6F2"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#stabilityGrad)"
              />
              <Area
                type="monotone"
                dataKey="deviation"
                name="Behavioral Deviation (%)"
                stroke="#8875FF"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#deviationGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        )}
      </CardContent>
    </Card>
  );
}
