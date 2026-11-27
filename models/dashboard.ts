export type DashboardTone = "teal" | "blue" | "violet" | "orange";
export type DashboardActivityTone = "mint" | "blue" | "peach";
export type DashboardOrderTone = "mint" | "peach" | "lilac" | "lemon";
export type DashboardOrderStatus = "Paid" | "Processing" | "Pending";

export type DashboardMetric = {
  label: string;
  amount: string;
  change: string;
  icon: string;
  tone: DashboardTone;
  note: string;
};

export type DashboardOrder = {
  id: string;
  customer: string;
  date: string;
  amount: string;
  status: DashboardOrderStatus;
  initials: string;
  tone: DashboardOrderTone;
};

export type DashboardActivity = {
  title: string;
  detail: string;
  time: string;
  icon: string;
  tone: DashboardActivityTone;
};

export type HeaderEmployeeProfile = {
  name: string;
  code: string;
  department: string;
  designation: string;
};

export type OrganizationDashboard = {
  id: string;
  name: string;
  workspaceType: string;
  initials: string;
  metrics: DashboardMetric[];
  revenue: {
    total: string;
    change: string;
    axis: [string, string, string, string, string];
    line: string;
    lastPoint: number;
    summary: string;
  };
  orderCount: number;
  orders: DashboardOrder[];
  activities: DashboardActivity[];
};
