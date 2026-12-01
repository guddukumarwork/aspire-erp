"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import { getErpValue } from "@/lib/utils/erp-storage";
import { getCompanyLocationLabel, type CompanyLocation } from "@/constants/company-location";
import { useErpUser } from "@/components/layout/erp-data-provider";
import type {
  HeaderEmployeeProfile,
  OrganizationDashboard,
} from "@/components/dashboard/models/dashboard";

const peopleStorageKey = "aspire-erp-people-data";
const peopleChangedEvent = "aspire-erp-people-updated";

const organizations: OrganizationDashboard[] = [
  {
    id: "aspire",
    name: "Aspire Infocom",
    workspaceType: "Technology · India",
    initials: "A",
    metrics: [
      { label: "Total revenue", amount: "₹ 8,42,600", change: "+12.8%", icon: "↗", tone: "teal", note: "vs. last month" },
      { label: "Total orders", amount: "1,248", change: "+8.2%", icon: "▤", tone: "blue", note: "vs. last month" },
      { label: "Active customers", amount: "486", change: "+4.6%", icon: "♙", tone: "violet", note: "vs. last month" },
      { label: "Pending invoices", amount: "₹ 1,28,400", change: "12 due", icon: "◷", tone: "orange", note: "needs attention" },
    ],
    revenue: {
      total: "₹ 8,42,600",
      change: "+12.8%",
      axis: ["₹ 10L", "₹ 7.5L", "₹ 5L", "₹ 2.5L", "₹ 0"],
      line: "M0 145 C40 135 50 145 85 121 S135 128 170 108 S220 119 255 92 S300 100 340 79 S390 97 425 67 S475 76 510 60 S560 73 595 40 S650 49 700 20",
      lastPoint: 20,
      summary: "Revenue rises steadily through the year",
    },
    orderCount: 18,
    orders: [
      { id: "#ASP-2048", customer: "Meridian Industries", date: "Oct 06, 2026", amount: "₹ 48,500", status: "Paid", initials: "MI", tone: "mint" },
      { id: "#ASP-2047", customer: "Northstar Retail", date: "Oct 05, 2026", amount: "₹ 26,800", status: "Processing", initials: "NR", tone: "peach" },
      { id: "#ASP-2046", customer: "Bluepeak Solutions", date: "Oct 05, 2026", amount: "₹ 1,12,000", status: "Paid", initials: "BS", tone: "lilac" },
      { id: "#ASP-2045", customer: "Cedar & Co.", date: "Oct 04, 2026", amount: "₹ 18,250", status: "Pending", initials: "CC", tone: "lemon" },
    ],
    activities: [
      { title: "Payment received", detail: "Meridian Industries · INV-1082", time: "12 min ago", icon: "✓", tone: "mint" },
      { title: "New order created", detail: "Order #ASP-2048 · ₹48,500", time: "48 min ago", icon: "+", tone: "blue" },
      { title: "Invoice overdue", detail: "Northstar Retail · INV-1076", time: "2 hours ago", icon: "!", tone: "peach" },
    ],
  },
  {
    id: "meridian",
    name: "Meridian Industries",
    workspaceType: "Manufacturing · India",
    initials: "M",
    metrics: [
      { label: "Net sales", amount: "₹ 24,68,200", change: "+9.4%", icon: "↗", tone: "teal", note: "vs. last month" },
      { label: "Production orders", amount: "382", change: "+6.1%", icon: "▤", tone: "blue", note: "vs. last month" },
      { label: "Active distributors", amount: "124", change: "+3.8%", icon: "♙", tone: "violet", note: "vs. last month" },
      { label: "Open receivables", amount: "₹ 4,32,800", change: "18 due", icon: "◷", tone: "orange", note: "needs attention" },
    ],
    revenue: {
      total: "₹ 24,68,200",
      change: "+9.4%",
      axis: ["₹ 30L", "₹ 22.5L", "₹ 15L", "₹ 7.5L", "₹ 0"],
      line: "M0 142 C38 128 48 139 85 116 S135 122 170 101 S220 112 255 96 S300 103 340 76 S390 89 425 73 S475 80 510 54 S560 65 595 47 S650 55 700 24",
      lastPoint: 24,
      summary: "Sales volume is growing across production lines",
    },
    orderCount: 42,
    orders: [
      { id: "#MER-0832", customer: "Westfield Components", date: "Oct 06, 2026", amount: "₹ 2,48,500", status: "Processing", initials: "WC", tone: "mint" },
      { id: "#MER-0831", customer: "Pioneer Supply Co.", date: "Oct 05, 2026", amount: "₹ 1,86,800", status: "Paid", initials: "PS", tone: "peach" },
      { id: "#MER-0830", customer: "Atlas Engineering", date: "Oct 05, 2026", amount: "₹ 3,12,000", status: "Pending", initials: "AE", tone: "lilac" },
      { id: "#MER-0829", customer: "Summit Hardware", date: "Oct 04, 2026", amount: "₹ 98,250", status: "Paid", initials: "SH", tone: "lemon" },
    ],
    activities: [
      { title: "Production batch completed", detail: "Batch #MB-310 · Unit 2", time: "18 min ago", icon: "✓", tone: "mint" },
      { title: "Purchase order approved", detail: "PO #MER-0832 · ₹2,48,500", time: "1 hour ago", icon: "+", tone: "blue" },
      { title: "Shipment scheduled", detail: "Atlas Engineering · Dispatch 14", time: "3 hours ago", icon: "!", tone: "peach" },
    ],
  },
  {
    id: "northstar",
    name: "Northstar Retail",
    workspaceType: "Retail · United States",
    initials: "N",
    metrics: [
      { label: "Gross sales", amount: "$ 186,420", change: "+16.2%", icon: "↗", tone: "teal", note: "vs. last month" },
      { label: "Store orders", amount: "2,806", change: "+11.3%", icon: "▤", tone: "blue", note: "vs. last month" },
      { label: "Returning shoppers", amount: "1,092", change: "+7.5%", icon: "♙", tone: "violet", note: "vs. last month" },
      { label: "Unfulfilled orders", amount: "146", change: "32 overdue", icon: "◷", tone: "orange", note: "needs attention" },
    ],
    revenue: {
      total: "$ 186,420",
      change: "+16.2%",
      axis: ["$ 200k", "$ 150k", "$ 100k", "$ 50k", "$ 0"],
      line: "M0 150 C40 144 50 126 85 132 S135 115 170 118 S220 93 255 106 S300 90 340 84 S390 66 425 75 S475 54 510 60 S560 39 595 43 S650 30 700 12",
      lastPoint: 12,
      summary: "Store sales are trending ahead of plan",
    },
    orderCount: 326,
    orders: [
      { id: "#NOR-5724", customer: "Willow & Pine", date: "Oct 06, 2026", amount: "$ 485.00", status: "Processing", initials: "WP", tone: "mint" },
      { id: "#NOR-5723", customer: "Harbor House", date: "Oct 05, 2026", amount: "$ 268.00", status: "Paid", initials: "HH", tone: "peach" },
      { id: "#NOR-5722", customer: "Juniper Market", date: "Oct 05, 2026", amount: "$ 1,120.00", status: "Paid", initials: "JM", tone: "lilac" },
      { id: "#NOR-5721", customer: "Oak & Main", date: "Oct 04, 2026", amount: "$ 182.50", status: "Pending", initials: "OM", tone: "lemon" },
    ],
    activities: [
      { title: "Online order fulfilled", detail: "Order #NOR-5724 · Willow & Pine", time: "9 min ago", icon: "✓", tone: "mint" },
      { title: "New store order", detail: "Order #NOR-5723 · $268.00", time: "35 min ago", icon: "+", tone: "blue" },
      { title: "Low stock alert", detail: "Canvas tote · Downtown store", time: "1 hour ago", icon: "!", tone: "peach" },
    ],
  },
];

type WorkspaceIconName = "master" | "inword" | "outword" | "mis";

const navItems: { icon: WorkspaceIconName; label: string; href: string }[] = [
  { icon: "master", label: "Master", href: "/masters" },
  { icon: "inword", label: "Inword", href: "#overview" },
  { icon: "outword", label: "Outword", href: "#overview" },
  { icon: "mis", label: "MIS", href: "#overview" },
];

function WorkspaceIcon({ name }: { name: WorkspaceIconName }) {
  const paths: Record<WorkspaceIconName, string> = {
    master: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
    inword: "M4 8.5 12 4l8 4.5-8 4.5-8-4.5ZM4 8.5V17l8 4 8-4V8.5M12 12v7m0 0-3-3m3 3 3-3",
    outword: "M4 8.5 12 4l4 2.2M4 8.5V17l8 4 4-2.2M4 8.5l8 4.5 4-2.2M12 13v8m2-17h6v6m0-6-8 8",
    mis: "M4 20V4M4 20h16M8 16l4-5 3 2 5-7",
  };

  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]} /></svg>;
}

function subscribeToEmployeeData(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(peopleChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(peopleChangedEvent, onChange);
  };
}

function getEmployeeDataSnapshot() {
  return getErpValue(peopleStorageKey);
}

function getServerEmployeeDataSnapshot() {
  return null;
}

function isHeaderRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function getHeaderEmployeeProfile(snapshot: string | null, email: string): HeaderEmployeeProfile | null {
  if (!snapshot) return null;

  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (!isHeaderRecord(parsed) || !Array.isArray(parsed.employees)) return null;
    const employee = parsed.employees.find((value) =>
      isHeaderRecord(value)
      && typeof value.email === "string"
      && value.email.trim().toLowerCase() === email.toLowerCase()
      && value.status === "Active",
    );
    if (!isHeaderRecord(employee) || typeof employee.name !== "string") return null;

    return {
      name: employee.name,
      code: typeof employee.code === "string" ? employee.code : "",
      department: typeof employee.department === "string" ? employee.department : "",
      designation: typeof employee.designation === "string" ? employee.designation : "",
    };
  } catch {
    return null;
  }
}

function getUserInitials(name: string) {
  return name
    .split(/[\s._@-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "U";
}

function Logo() {
  return <Image src="/aspire-logo.png" alt="Aspire Infocom Technology" width={768} height={768} className="sidebar-logo" priority />;
}

export default function Dashboard({
  userEmail,
  initialLocation,
}: {
  userEmail: string;
  initialLocation: CompanyLocation;
}) {
  const router = useRouter();
  const user = useErpUser();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const peopleSnapshot = useSyncExternalStore(
    subscribeToEmployeeData,
    getEmployeeDataSnapshot,
    getServerEmployeeDataSnapshot,
  );
  const organization = organizations[0];
  const employeeProfile = useMemo(
    () => getHeaderEmployeeProfile(peopleSnapshot, userEmail),
    [peopleSnapshot, userEmail],
  );
  const profileName = user?.name || employeeProfile?.name || userEmail;
  const profileRole = user?.role || employeeProfile?.designation || "Administrator";
  const profileDepartment = user?.department || employeeProfile?.department || "";
  const employeeId = user?.employeeId || employeeProfile?.code;

  async function handleSignOut() {
    setIsSigningOut(true);
    setSignOutError("");

    try {
      const response = await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      if (!response.ok) throw new Error("Sign-out failed. Please try again.");
      router.replace("/");
      router.refresh();
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : "Sign-out failed. Please try again.");
      setIsSigningOut(false);
    }
  }

  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <div className="topbar-heading">
          <div className="topbar-brand">
            <Link href="/" className="sidebar-brand" aria-label="Aspire ERP home"><Logo /></Link>
          </div>
          <div className="topbar-actions">
            <button className="icon-button notification-button" aria-label="Notifications"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></svg><i /></button>
            <div className="header-user-profile" aria-label={`Signed in as ${profileName}`}>
              <span className="topbar-avatar" aria-hidden="true">{getUserInitials(profileName)}</span>
              <span className="header-user-details">
                <b>{profileName}</b>
                <small>{profileDepartment ? `${profileRole} · ${profileDepartment}` : profileRole}</small>
                {employeeId && <small>Employee ID: {employeeId}</small>}
                <small>{user?.email ?? userEmail}</small>
                <small>Location: {getCompanyLocationLabel(initialLocation)}</small>
              </span>
            </div>
            <button className="sign-out-button" type="button" onClick={handleSignOut} disabled={isSigningOut}>
              {isSigningOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
          {signOutError && <p className="sign-out-error" role="alert">{signOutError}</p>}
        </div>
        <div className="topbar-navigation">
          <span className="sidebar-section-label">WORKSPACE</span>
          <nav className="sidebar-nav" aria-label="Main navigation">
              {navItems.map((item) => item.label === "Master" ? (
                <details className="sidebar-nav-group" key={item.label}>
                  <summary className="nav-item" data-label={item.label}>
                    <span className="nav-icon"><WorkspaceIcon name={item.icon} /></span>
                    {item.label}
                    <span className="nav-group-chevron" aria-hidden="true">⌄</span>
                  </summary>
                  <div className="sidebar-subnav" aria-label="Master submenu">
                    <Link className="nav-subitem" href="/super-admins/new" data-label="Create Super Admin"><span aria-hidden="true">＋</span>Create Super Admin</Link>
                    <Link className="nav-subitem" href="/masters/resources" data-label="Add Resource"><span aria-hidden="true">＋</span>Add Resource</Link>
                    <Link className="nav-subitem" href="/masters/customers" data-label="Add Customer"><span aria-hidden="true">＋</span>Add Customer</Link>
                    <Link className="nav-subitem" href="/masters/parts" data-label="Parts"><span aria-hidden="true">▤</span>Parts</Link>
                    <Link className="nav-subitem" href="/masters/part-numbers" data-label="Part No."><span aria-hidden="true">#</span>Part No.</Link>
                    <Link className="nav-subitem" href="/masters/order-part-numbers" data-label="Order Part No."><span aria-hidden="true">≡</span>Order Part No.</Link>
                    <Link className="nav-subitem" href="/masters/asset-owners" data-label="Asset Owner Name"><span aria-hidden="true">♙</span>Asset Owner Name</Link>
                    <Link className="nav-subitem" href="/masters/hardware-categories" data-label="Hardware Category"><span aria-hidden="true">▦</span>Hardware Category</Link>
                    <Link className="nav-subitem" href="/masters/item-names" data-label="Item Name"><span aria-hidden="true">▧</span>Item Name</Link>
                    <Link className="nav-subitem" href="/masters/inventory-categories" data-label="Inventory Category"><span aria-hidden="true">▦</span>Inventory Category</Link>
                    <Link className="nav-subitem" href="/masters/warehouse-columns" data-label="Warehouse Columns"><span aria-hidden="true">▤</span>Warehouse Columns</Link>
                    <Link className="nav-subitem" href="/masters/incoming-part-statuses" data-label="Incoming Part Status"><span aria-hidden="true">✓</span>Incoming Part Status</Link>
                    <Link className="nav-subitem" href="/masters/item-names" data-label="Item Name"><span aria-hidden="true">▧</span>Item Name</Link>
                  </div>
                </details>
              ) : item.label === "Inword" ? (
                <details className="sidebar-nav-group" key={item.label}>
                  <summary className="nav-item" data-label={item.label}>
                    <span className="nav-icon"><WorkspaceIcon name={item.icon} /></span>
                    {item.label}
                    <span className="nav-group-chevron" aria-hidden="true">⌄</span>
                  </summary>
                  <div className="sidebar-subnav" aria-label="Inword submenu">
                    <Link className="nav-subitem" href="/incoming-material" data-label="Incoming Material"><span aria-hidden="true">▣</span>Add Incoming Material</Link>
                  </div>
                </details>
              ) : item.label === "Outword" ? (
                <details className="sidebar-nav-group" key={item.label}>
                  <summary className="nav-item" data-label={item.label}>
                    <span className="nav-icon"><WorkspaceIcon name={item.icon} /></span>
                    {item.label}
                    <span className="nav-group-chevron" aria-hidden="true">⌄</span>
                  </summary>
                  <div className="sidebar-subnav" aria-label="Outword submenu">
                    <Link className="nav-subitem" href="/outgoing-customer-hardware" data-label="Outgoing customer hardware"><span aria-hidden="true">↗</span>Outgoing customer hardware</Link>
                  </div>
                </details>
              ) : item.label === "MIS" ? (
                <details className="sidebar-nav-group" key={item.label}>
                  <summary className="nav-item" data-label={item.label}>
                    <span className="nav-icon"><WorkspaceIcon name={item.icon} /></span>
                    {item.label}
                    <span className="nav-group-chevron" aria-hidden="true">⌄</span>
                  </summary>
                  <div className="sidebar-subnav" aria-label="MIS submenu">
                    <Link className="nav-subitem" href="/reports" data-label="Report"><span aria-hidden="true">▤</span>Report</Link>
                  </div>
                </details>
              ) : (
                <Link className="nav-item" href={item.href} key={item.label} data-label={item.label}>
                  <span className="nav-icon"><WorkspaceIcon name={item.icon} /></span>
                  {item.label}
                </Link>
              ))}
          </nav>
        </div>
      </header>

      <section className="dashboard-main" id="overview">
        <div className="dashboard-content">
          <section className="metrics-grid" aria-label={`${organization.name} business metrics`}>
            {organization.metrics.map((metric) => (
              <article className="metric-card" key={metric.label}>
                <div className="metric-top"><span>{metric.label}</span><span className={`metric-icon ${metric.tone}`}>{metric.icon}</span></div>
                <strong>{metric.amount}</strong>
                <div className="metric-bottom"><span className={metric.tone === "orange" ? "change-neutral" : "change-positive"}>{metric.change}</span><span>{metric.note}</span></div>
                {metric.tone === "teal" && <div className="metric-sparkline"><svg viewBox="0 0 120 32" preserveAspectRatio="none"><path d={organization.revenue.line} /></svg></div>}
              </article>
            ))}
          </section>

          <section className="dashboard-grid">
            <article className="panel revenue-panel">
              <div className="panel-heading">
                <div><h2>Revenue overview</h2><p>{organization.revenue.summary}</p></div>
                <button className="select-button">This year <span>⌄</span></button>
              </div>
              <div className="revenue-summary"><strong>{organization.revenue.total}</strong><span className="change-positive">↗ {organization.revenue.change}</span><small>vs. previous year</small></div>
              <div className="chart-wrap">
                <div className="chart-y-labels">{organization.revenue.axis.map((label) => <span key={label}>{label}</span>)}</div>
                <div className="chart">
                  <div className="chart-gridlines"><i /><i /><i /><i /><i /></div>
                  <svg className="revenue-chart" viewBox="0 0 700 180" preserveAspectRatio="none" role="img" aria-label={organization.revenue.summary}>
                    <defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#1b8791" stopOpacity=".18" /><stop offset="100%" stopColor="#1b8791" stopOpacity="0" /></linearGradient></defs>
                    <path className="chart-area" d={`${organization.revenue.line} V180 H0Z`} />
                    <path className="chart-line" d={organization.revenue.line} />
                    <circle cx="700" cy={organization.revenue.lastPoint} r="5" />
                  </svg>
                  <div className="chart-x-labels"><span>Jan</span><span>Feb</span><span>Mar</span><span>Apr</span><span>May</span><span>Jun</span><span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span><span>Dec</span></div>
                </div>
              </div>
              <div className="chart-legend"><span><i className="legend-current" />This year</span><span><i className="legend-previous" />Last year</span></div>
            </article>
            <article className="panel activity-panel">
              <div className="panel-heading"><div><h2>Recent activity</h2><p>Latest updates from this organization</p></div><button className="text-button">View all <span>→</span></button></div>
              <div className="activity-list">
                {organization.activities.map((item) => (
                  <div className="activity-item" key={`${item.title}-${item.detail}`}>
                    <span className={`activity-icon ${item.tone}`}>{item.icon}</span>
                    <span className="activity-copy"><b>{item.title}</b><small>{item.detail}</small><small className="activity-time">{item.time}</small></span>
                  </div>
                ))}
              </div>
              <button className="activity-footer">See all activity <span>→</span></button>
            </article>
          </section>

          <section className="panel orders-panel">
            <div className="panel-heading">
              <div><h2>Recent orders</h2><p>This organization has <b>{organization.orderCount} orders</b> this month</p></div>
              <button className="text-button">View all orders <span>→</span></button>
            </div>
            <div className="orders-table-wrap">
              <table className="orders-table">
                <thead><tr><th>ORDER</th><th>CUSTOMER</th><th>DATE</th><th>AMOUNT</th><th>STATUS</th></tr></thead>
                <tbody>{organization.orders.map((order) => <tr key={order.id}>
                  <td className="order-id">{order.id}</td>
                  <td><span className="customer-cell"><span className={`customer-avatar ${order.tone}`}>{order.initials}</span>{order.customer}</span></td>
                  <td className="order-date">{order.date}</td><td className="order-amount">{order.amount}</td>
                  <td><span className={`status-pill ${order.status.toLowerCase()}`}><i />{order.status}</span></td>
                </tr>)}</tbody>
              </table>
            </div>
          </section>
          <footer className="dashboard-footer"><span>Sample dashboard data · {organization.name}</span><span>All systems operational <i /></span></footer>
        </div>
      </section>
    </main>
  );
}
