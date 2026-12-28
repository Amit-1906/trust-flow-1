import {
  Activity,
  Bell,
  Box,
  Cpu,
  Dna,
  FileSearch,
  FolderKanban,
  LifeBuoy,
  Radar,
  Settings,
  ShieldCheck,
  TrendingUp,
  Zap,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    title: "Intelligence Command Center",
    href: "/dashboard",
    icon: Activity,
  },
  {
    title: "Projects",
    href: "/projects",
    icon: FolderKanban,
  },
  {
    title: "Project DNA",
    href: "/project-dna",
    icon: Dna,
  },
  {
    title: "Event Intelligence",
    href: "/intelligence/events",
    icon: Activity,
  },
  {
    title: "Failure Radar",
    href: "/failure-radar",
    icon: Radar,
    badge: "2",
  },
  {
    title: "Digital Twin",
    href: "/digital-twin",
    icon: Cpu,
  },
  {
    title: "Evidence Intelligence",
    href: "/evidence-intelligence",
    icon: FileSearch,
  },
  {
    title: "Autonomous Recovery",
    href: "/autonomous-recovery",
    icon: Zap,
  },
  {
    title: "Project Rescue Center",
    href: "/project-rescue-center",
    icon: LifeBuoy,
  },
  {
    title: "Trust Analytics",
    href: "/trust-analytics",
    icon: TrendingUp,
  },
  {
    title: "Financial Protection",
    href: "/financial-protection",
    icon: ShieldCheck,
  },
  {
    title: "Project Black Box",
    href: "/project-black-box",
    icon: Box,
  },
  {
    title: "Notifications",
    href: "/notifications",
    icon: Bell,
  },
  {
    title: "Settings",
    href: "/settings",
    icon: Settings,
  },
];
