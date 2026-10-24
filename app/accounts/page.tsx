"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";

type EntryType = "income" | "expense";
type EntryStatus = "Paid" | "Pending";

type Entry = {
  id: string;
  type: EntryType;
  description: string;
  category: string;
  party: string;
  date: string;
  method: string;
  status: EntryStatus;
  amount: number;
};

type EntryDraft = Omit<Entry, "id">;

const storageKey = "aspire-erp-account-entries";
const storageUnavailable = "__aspire_erp_storage_unavailable__";
const storageChangedEvent = "aspire-erp-accounts-updated";
const incomeCategories = ["Sales", "Services", "Interest", "Other income"];
const expenseCategories = ["Operations", "Salaries", "Rent", "Software", "Travel", "Utilities", "Other expense"];
const navigation = [
  { icon: "▦", label: "Master", href: "/masters" },
  { icon: "▤", label: "Inword", href: "/dashboard#overview" },
  { icon: "▧", label: "Outword", href: "/dashboard#overview" },
  { icon: "▥", label: "MIS", href: "/dashboard#overview" },
];

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function subscribeToEntries(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(storageChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(storageChangedEvent, onChange);
  };
}

function getEntriesSnapshot() {
  try {
    return window.localStorage.getItem(storageKey) ?? "[]";
  } catch {
    return storageUnavailable;
  }
}

function getServerEntriesSnapshot() {
  return null;
}

function todayLocal() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createDraft(type: EntryType = "income"): EntryDraft {
  return {
    type,
    description: "",
    category: type === "income" ? incomeCategories[0] : expenseCategories[0],
    party: "",
    date: todayLocal(),
    method: "Bank transfer",
    status: "Paid",
    amount: 0,
  };
}

function isEntry(value: unknown): value is Entry {
  if (!value || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;
  return typeof entry.id === "string"
    && (entry.type === "income" || entry.type === "expense")
    && typeof entry.description === "string"
    && typeof entry.category === "string"
    && typeof entry.party === "string"
    && typeof entry.date === "string"
    && typeof entry.method === "string"
    && (entry.status === "Paid" || entry.status === "Pending")
    && typeof entry.amount === "number"
    && Number.isFinite(entry.amount)
    && entry.amount > 0;
}

export default function AccountsPage() {
  const snapshot = useSyncExternalStore(subscribeToEntries, getEntriesSnapshot, getServerEntriesSnapshot);
  const [actionError, setActionError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<EntryDraft>(createDraft());
  const [activeFilter, setActiveFilter] = useState<"all" | EntryType>("all");
  const [search, setSearch] = useState("");
  const [monthFilter, setMonthFilter] = useState("");
  const loaded = useMemo(() => {
    if (snapshot === null) return { entries: [] as Entry[], error: "" };
    if (snapshot === storageUnavailable) return { entries: [] as Entry[], error: "Browser storage is unavailable. Enable storage to use the Accounts workspace." };
    try {
      const parsed: unknown = JSON.parse(snapshot);
      if (!Array.isArray(parsed) || !parsed.every(isEntry)) throw new Error("Invalid saved entries");
      return { entries: parsed, error: "" };
    } catch {
      return { entries: [] as Entry[], error: "Saved account data has an invalid format. Clear this browser's saved account data to continue." };
    }
  }, [snapshot]);
  const entries = loaded.entries;
  const storageError = actionError || loaded.error;
  const ready = snapshot !== null && !loaded.error;

  function persistEntries(nextEntries: Entry[]) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(nextEntries));
      setActionError("");
      window.dispatchEvent(new Event(storageChangedEvent));
    } catch {
      setActionError("Your changes could not be saved in this browser. Check available storage and try again.");
    }
  }

  const totals = useMemo(() => entries.reduce(
    (result, entry) => {
      if (entry.type === "income") result.income += entry.amount;
      else result.expenses += entry.amount;
      if (entry.status === "Pending") result.pending += entry.amount;
      return result;
    },
    { income: 0, expenses: 0, pending: 0 },
  ), [entries]);

  const visibleEntries = useMemo(() => {
    const query = search.trim().toLowerCase();
    return entries
      .filter((entry) => activeFilter === "all" || entry.type === activeFilter)
      .filter((entry) => !monthFilter || entry.date.startsWith(monthFilter))
      .filter((entry) => !query || [entry.description, entry.category, entry.party, entry.method].some((value) => value.toLowerCase().includes(query)))
      .sort((left, right) => right.date.localeCompare(left.date));
  }, [activeFilter, entries, monthFilter, search]);

  function openNewEntry(type: EntryType) {
    setEditingId(null);
    setDraft(createDraft(type));
    setDialogOpen(true);
  }

  function openEditEntry(entry: Entry) {
    setEditingId(entry.id);
    setDraft({
      type: entry.type,
      description: entry.description,
      category: entry.category,
      party: entry.party,
      date: entry.date,
      method: entry.method,
      status: entry.status,
      amount: entry.amount,
    });
    setDialogOpen(true);
  }

  function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const amount = Number(formData.get("amount"));
    if (!Number.isFinite(amount) || amount <= 0) return;

    const nextEntry: Entry = {
      id: editingId ?? crypto.randomUUID(),
      ...draft,
      description: String(formData.get("description")).trim(),
      category: String(formData.get("category")),
      party: String(formData.get("party")).trim(),
      date: String(formData.get("date")),
      method: String(formData.get("method")),
      status: String(formData.get("status")) as EntryStatus,
      amount,
    };
    persistEntries(editingId
      ? entries.map((entry) => entry.id === editingId ? nextEntry : entry)
      : [nextEntry, ...entries]);
    setDialogOpen(false);
  }

  function deleteEntry(id: string) {
    if (window.confirm("Delete this account entry? This cannot be undone.")) {
      persistEntries(entries.filter((entry) => entry.id !== id));
    }
  }

  return (
    <main className="dashboard-shell">
      <aside className="sidebar">
        <Link href="/" className="sidebar-brand" aria-label="Aspire ERP home">
          <Image src="/aspire-logo.png" alt="Aspire Infocom Technology" width={768} height={768} className="sidebar-logo" priority />
        </Link>
        <div className="workspace-switcher">
          <span className="workspace-avatar">A</span>
          <span className="workspace-name"><b>Aspire Infocom</b><small>Enterprise workspace</small></span>
          <span className="workspace-chevron">⌄</span>
        </div>
        <span className="sidebar-section-label">WORKSPACE</span>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {navigation.map((item) => item.label === "Master" ? (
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

      <section className="dashboard-main">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span>/</span><b>Accounts</b></div>
          <div className="topbar-actions">
            <div className="search-box">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></svg>
              <input aria-label="Search accounts" placeholder="Search anything..." />
              <kbd>⌘ K</kbd>
            </div>
            <button className="icon-button notification-button" aria-label="Notifications"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></svg><i /></button>
            <span className="topbar-avatar">AK</span>
          </div>
        </header>

        <div className="dashboard-content accounts-content">
          <div className="accounts-heading">
            <div>
              <span className="eyebrow">FINANCE WORKSPACE</span>
              <h1>Accounts</h1>
              <p>Keep track of your earnings, expenses, and cash flow.</p>
            </div>
            <div className="accounts-actions">
              <button className="account-action income-action" onClick={() => openNewEntry("income")}><span>＋</span> Add income</button>
              <button className="account-action expense-action" onClick={() => openNewEntry("expense")}><span>＋</span> Add expense</button>
            </div>
          </div>

          {storageError && <div className="storage-notice" role="alert">{storageError}</div>}

          <section className="account-summary-grid" aria-label="Account totals">
            <article className="account-summary-card">
              <div><span>Total income</span><span className="account-summary-icon income-icon">↗</span></div>
              <strong>{ready ? currency.format(totals.income) : "—"}</strong>
              <small>Recorded earnings</small>
            </article>
            <article className="account-summary-card">
              <div><span>Total expenses</span><span className="account-summary-icon expense-icon">↘</span></div>
              <strong>{ready ? currency.format(totals.expenses) : "—"}</strong>
              <small>Recorded spending</small>
            </article>
            <article className="account-summary-card">
              <div><span>Net balance</span><span className="account-summary-icon balance-icon">₹</span></div>
              <strong>{ready ? currency.format(totals.income - totals.expenses) : "—"}</strong>
              <small>Income minus expenses</small>
            </article>
            <article className="account-summary-card">
              <div><span>Pending entries</span><span className="account-summary-icon pending-icon">◷</span></div>
              <strong>{ready ? currency.format(totals.pending) : "—"}</strong>
              <small>Awaiting payment or receipt</small>
            </article>
          </section>

          <section className="panel transactions-panel">
            <div className="transactions-heading">
              <div><h2>Transactions</h2><p>Review and manage your income and expenses.</p></div>
              <label className="month-filter">Month <input type="month" value={monthFilter} onChange={(event) => setMonthFilter(event.target.value)} aria-label="Filter by month" /></label>
            </div>
            <div className="transaction-toolbar">
              <div className="transaction-tabs" aria-label="Transaction type filter">
                {(["all", "income", "expense"] as const).map((filter) => (
                  <button className={activeFilter === filter ? "selected" : ""} key={filter} onClick={() => setActiveFilter(filter)}>
                    {filter === "all" ? "All entries" : filter === "income" ? "Income" : "Expenses"}
                  </button>
                ))}
              </div>
              <label className="transaction-search">
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></svg>
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find an entry..." aria-label="Search transactions" />
              </label>
            </div>
            <div className="orders-table-wrap">
              <table className="orders-table account-table">
                <thead><tr><th>ENTRY</th><th>CATEGORY / PARTY</th><th>DATE</th><th>METHOD</th><th>STATUS</th><th className="amount-heading">AMOUNT</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
                <tbody>
                  {visibleEntries.map((entry) => (
                    <tr key={entry.id}>
                      <td><span className={`entry-type-icon ${entry.type}`}>{entry.type === "income" ? "↙" : "↗"}</span><span className="entry-description">{entry.description}</span></td>
                      <td><span className="entry-category">{entry.category}</span>{entry.party && <small className="entry-party">{entry.party}</small>}</td>
                      <td className="order-date">{entry.date}</td>
                      <td className="order-date">{entry.method}</td>
                      <td><span className={`status-pill ${entry.status.toLowerCase()}`}><i />{entry.status}</span></td>
                      <td className={`entry-amount ${entry.type}`}>{entry.type === "income" ? "+" : "−"}{currency.format(entry.amount)}</td>
                      <td className="entry-actions"><button type="button" aria-label={`Edit ${entry.description}`} onClick={() => openEditEntry(entry)}>Edit</button><button type="button" aria-label={`Delete ${entry.description}`} onClick={() => deleteEntry(entry.id)}>Delete</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {visibleEntries.length === 0 && (
                <div className="transactions-empty">
                  <span className="empty-ledger-icon">₹</span>
                  <strong>{entries.length === 0 ? "Your account is ready" : "No matching entries"}</strong>
                  <p>{entries.length === 0 ? "Add your first income or expense to start tracking cash flow." : "Try changing the filters or search term."}</p>
                  {entries.length === 0 && <div><button className="empty-add-income" onClick={() => openNewEntry("income")}>Add income</button><button className="empty-add-expense" onClick={() => openNewEntry("expense")}>Add expense</button></div>}
                </div>
              )}
            </div>
            <div className="transactions-footer"><span>Showing {visibleEntries.length} of {entries.length} entries</span><span>Entries are saved in this browser</span></div>
          </section>
          <footer className="dashboard-footer"><span>© 2026 Aspire Infocom Technology</span><span>All systems operational <i /></span></footer>
        </div>
      </section>

      {dialogOpen && (
        <div className="entry-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialogOpen(false); }}>
          <section className="entry-modal" role="dialog" aria-modal="true" aria-labelledby="entry-modal-title">
            <div className="entry-modal-heading">
              <div><span className="eyebrow">{editingId ? "UPDATE YOUR LEDGER" : "ACCOUNT ENTRY"}</span><h2 id="entry-modal-title">{editingId ? "Edit entry" : "Add an entry"}</h2></div>
              <button className="modal-close" onClick={() => setDialogOpen(false)} aria-label="Close dialog">×</button>
            </div>
            <div className="entry-type-switch" aria-label="Entry type">
              <button type="button" className={draft.type === "income" ? "income-selected" : ""} onClick={() => setDraft({ ...draft, type: "income", category: incomeCategories[0] })}>↙ &nbsp; Money in</button>
              <button type="button" className={draft.type === "expense" ? "expense-selected" : ""} onClick={() => setDraft({ ...draft, type: "expense", category: expenseCategories[0] })}>↗ &nbsp; Money out</button>
            </div>
            <form className="entry-form" onSubmit={saveEntry}>
              <label className="form-field amount-field"><span>Amount <b>*</b></span><div><span>₹</span><input name="amount" type="number" min="0.01" step="0.01" placeholder="0.00" defaultValue={editingId ? draft.amount : ""} required autoFocus /></div></label>
              <label className="form-field"><span>Description <b>*</b></span><input name="description" type="text" placeholder={draft.type === "income" ? "e.g. Website project payment" : "e.g. Monthly office rent"} defaultValue={draft.description} maxLength={100} required /></label>
              <div className="form-field-row">
                <label className="form-field"><span>Category <b>*</b></span><select name="category" value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })}>{(draft.type === "income" ? incomeCategories : expenseCategories).map((category) => <option key={category}>{category}</option>)}</select></label>
                <label className="form-field"><span>Date <b>*</b></span><input name="date" type="date" defaultValue={draft.date} required /></label>
              </div>
              <label className="form-field"><span>Customer / supplier</span><input name="party" type="text" placeholder="Who was this with?" defaultValue={draft.party} maxLength={100} /></label>
              <div className="form-field-row">
                <label className="form-field"><span>Payment method</span><select name="method" defaultValue={draft.method}><option>Bank transfer</option><option>Cash</option><option>Card</option><option>UPI</option><option>Cheque</option><option>Other</option></select></label>
                <label className="form-field"><span>Status</span><select name="status" defaultValue={draft.status}><option>Paid</option><option>Pending</option></select></label>
              </div>
              <div className="entry-form-actions"><button type="button" className="cancel-entry" onClick={() => setDialogOpen(false)}>Cancel</button><button type="submit" className="save-entry">{editingId ? "Save changes" : `Save ${draft.type}`}</button></div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
