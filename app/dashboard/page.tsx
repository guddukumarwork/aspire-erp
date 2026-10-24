"use client";
import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore, type ChangeEvent } from "react";

type Tone = "teal" | "blue" | "violet" | "orange";
type ActivityTone = "mint" | "blue" | "peach";
type OrderTone = "mint" | "peach" | "lilac" | "lemon";
type OrderStatus = "Paid" | "Processing" | "Pending";

type Metric = {
  label: string;
  amount: string;
  change: string;
  icon: string;
  tone: Tone;
  note: string;
};

type Order = {
  id: string;
  customer: string;
  date: string;
  amount: string;
  status: OrderStatus;
  initials: string;
  tone: OrderTone;
};

type Activity = {
  title: string;
  detail: string;
  time: string;
  icon: string;
  tone: ActivityTone;
};

type OrganizationDashboard = {
  id: string;
  name: string;
  workspaceType: string;
  initials: string;
  metrics: Metric[];
  revenue: {
    total: string;
    change: string;
    axis: [string, string, string, string, string];
    line: string;
    lastPoint: number;
    summary: string;
  };
  orderCount: number;
  orders: Order[];
  activities: Activity[];
};

const organizationStorageKey = "aspire-erp-active-organization";
const organizationChangedEvent = "aspire-erp-organization-change";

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

const navItems = [
  { icon: "▦", label: "Master", href: "/masters" },
  { icon: "▤", label: "Inword", href: "#overview" },
  { icon: "▧", label: "Outword", href: "#overview" },
  { icon: "▥", label: "MIS", href: "#overview" },
];

function subscribeToOrganizationSelection(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(organizationChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(organizationChangedEvent, onChange);
  };
}

function getOrganizationSelectionSnapshot() {
  const savedOrganizationId = window.localStorage.getItem(organizationStorageKey);
  return organizations.find((item) => item.id === savedOrganizationId)?.id ?? organizations[0].id;
}

function getServerOrganizationSelectionSnapshot() {
  return organizations[0].id;
}

function Logo() {
  return <Image src="/aspire-logo.png" alt="Aspire Infocom Technology" width={768} height={768} className="sidebar-logo" priority />;
}

export default function Dashboard() {
  const activeOrganizationId = useSyncExternalStore(
    subscribeToOrganizationSelection,
    getOrganizationSelectionSnapshot,
    getServerOrganizationSelectionSnapshot,
  );
  const organization = organizations.find((item) => item.id === activeOrganizationId) ?? organizations[0];

  function handleOrganizationChange(event: ChangeEvent<HTMLSelectElement>) {
    const organizationId = event.target.value;
    window.localStorage.setItem(organizationStorageKey, organizationId);
    window.dispatchEvent(new Event(organizationChangedEvent));
  }

  return (
    <main className="dashboard-shell">
      <aside className="sidebar">
        <Link href="/" className="sidebar-brand" aria-label="Aspire ERP home"><Logo /></Link>
        <div className="workspace-switcher">
          <span className="workspace-avatar">{organization.initials}</span>
          <span className="workspace-name"><b>{organization.name}</b><small>{organization.workspaceType}</small></span>
          <span className="workspace-chevron" aria-hidden="true">⌄</span>
          <select className="workspace-select" aria-label="Select organization" value={organization.id} onChange={handleOrganizationChange}>
            {organizations.map((item) => <option key={item.id} value={item.id}>{item.name} — {item.workspaceType}</option>)}
          </select>
        </div>
        <span className="sidebar-section-label">WORKSPACE</span>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {navItems.map((item) => item.label === "Master" ? (
            <details className="sidebar-nav-group" key={item.label}>
              <summary className="nav-item" data-label={item.label}>
                <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                {item.label}
                <span className="nav-group-chevron" aria-hidden="true">⌄</span>
              </summary>
              <div className="sidebar-subnav" aria-label="Master submenu">
                <Link className="nav-subitem" href="/masters/resources" data-label="Add Resource"><span aria-hidden="true">＋</span>Add Resource</Link>
                <Link className="nav-subitem" href="/masters/customers" data-label="Add Customer"><span aria-hidden="true">＋</span>Add Customer</Link>
                <Link className="nav-subitem" href="/masters/parts" data-label="Parts"><span aria-hidden="true">▤</span>Parts</Link>
                <Link className="nav-subitem" href="/masters/asset-owners" data-label="Asset Owner Name"><span aria-hidden="true">♙</span>Asset Owner Name</Link>
                <Link className="nav-subitem" href="/masters/hardware-categories" data-label="Hardware Category"><span aria-hidden="true">▦</span>Hardware Category</Link>
                <Link className="nav-subitem" href="/masters/item-names" data-label="Item Name"><span aria-hidden="true">▧</span>Item Name</Link>
                <Link className="nav-subitem" href="/masters/inventory-categories" data-label="Inventory Category"><span aria-hidden="true">▦</span>Inventory Category</Link>
                <Link className="nav-subitem" href="/masters/warehouse-columns" data-label="Warehouse Columns"><span aria-hidden="true">▤</span>Warehouse Columns</Link>
                <Link className="nav-subitem" href="/masters/warehouse-locations" data-label="Warehouse Location"><span aria-hidden="true">⌖</span>Warehouse Location</Link>
                <Link className="nav-subitem" href="/masters/incoming-part-statuses" data-label="Incoming Part Status"><span aria-hidden="true">✓</span>Incoming Part Status</Link>
                <Link className="nav-subitem" href="/masters/item-names" data-label="Item Name"><span aria-hidden="true">▧</span>Item Name</Link>
              </div>
            </details>
          ) : item.label === "Inword" ? (
            <details className="sidebar-nav-group" key={item.label}>
              <summary className="nav-item" data-label={item.label}>
                <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                {item.label}
                <span className="nav-group-chevron" aria-hidden="true">⌄</span>
              </summary>
              <div className="sidebar-subnav" aria-label="Inword submenu">
                <Link className="nav-subitem" href="/incoming-from-ir" data-label="Incoming from IR">
                  <span aria-hidden="true">↘</span>
                  Incoming from IR
                </Link>
                <Link className="nav-subitem" href="/incoming-material" data-label="Incoming Material"><span aria-hidden="true">▣</span>Incoming Material</Link>
              </div>
            </details>
          ) : item.label === "Outword" ? (
            <details className="sidebar-nav-group" key={item.label}>
              <summary className="nav-item" data-label={item.label}>
                <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                {item.label}
                <span className="nav-group-chevron" aria-hidden="true">⌄</span>
              </summary>
              <div className="sidebar-subnav" aria-label="Outword submenu">
                <Link className="nav-subitem" href="/outgoing-customer-hardware" data-label="Outgoing customer hardware"><span aria-hidden="true">↗</span>Outgoing customer hardware</Link>
                <Link className="nav-subitem" href="/shipment-details" data-label="Shipment details"><span aria-hidden="true">▤</span>Shipment details</Link>
                <Link className="nav-subitem" href="/delivery-details" data-label="Delivery details"><span aria-hidden="true">▣</span>Delivery details</Link>
              </div>
            </details>
          ) : (
            <Link className="nav-item" href={item.href} key={item.label} data-label={item.label}>
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>

      <section className="dashboard-main" id="overview">
        <header className="topbar">
          <div className="breadcrumb"><span>{organization.name}</span><span>/</span><b>Overview</b></div>
          <div className="topbar-actions">
            <div className="search-box">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></svg>
              <input aria-label="Search" placeholder={`Search ${organization.name}...`} />
              <kbd>⌘ K</kbd>
            </div>
            <button className="icon-button notification-button" aria-label="Notifications"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></svg><i /></button>
            <span className="topbar-avatar">AK</span>
          </div>
        </header>

        <div className="dashboard-content">
          <div className="welcome-row">
            <div>
              <span className="eyebrow">{organization.workspaceType.toUpperCase()} WORKSPACE</span>
              <h1>{organization.name} overview <span aria-hidden="true">✳</span></h1>
              <p>Your organization&apos;s latest business snapshot.</p>
            </div>
            <button className="date-filter"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M7.5 3v4M16.5 3v4M3.5 9h17" /></svg>Last 30 days <span>⌄</span></button>
          </div>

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
