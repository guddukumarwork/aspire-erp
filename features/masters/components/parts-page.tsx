"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { createErpObjectId, getErpValue, setErpValue } from "@/lib/utils/erp-storage";
import { isPartMaster as isPart, type PartMaster as Part } from "@/features/masters/models/masters";
import { useErpPermission } from "@/components/layout/erp-data-provider";

type SearchOption = {
  value: string;
  label: string;
};

function SearchableSelect({
  name,
  label,
  options,
  defaultValue = "",
  disabled = false,
  hint,
  className,
  idSuffix,
}: {
  name: string;
  label: string;
  options: SearchOption[];
  defaultValue?: string;
  disabled?: boolean;
  hint?: ReactNode;
  className?: string;
  idSuffix?: string;
}) {
  const selectedOption = options.find((option) => option.value === defaultValue);
  const [selectedValue, setSelectedValue] = useState(selectedOption?.value ?? "");
  const [query, setQuery] = useState(selectedOption?.label ?? "");
  const [open, setOpen] = useState(false);
  const optionsId = `${name}${idSuffix ? `-${idSuffix}` : ""}-options`;
  const currentOption = options.find((option) => option.value === selectedValue);
  const filteredOptions = options.filter((option) => option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));

  function updateQuery(value: string) {
    setQuery(value);
  }

  return (
    <label className={`form-field searchable-select-field${className ? ` ${className}` : ""}`}>
      <span>{label} <b>*</b></span>
      <div className="searchable-select-control">
        <input type="hidden" name={name} value={selectedValue} />
        <button
          type="button"
          className="searchable-select-trigger"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={optionsId}
          aria-label={`${label}: ${currentOption?.label ?? "Select an option"}`}
          disabled={disabled}
          onClick={() => { setQuery(""); setOpen(!open); }}
        >
          <span>{currentOption?.label ?? "Select an option"}</span><span className="searchable-select-chevron" aria-hidden="true">⌄</span>
        </button>
        {open && !disabled && (
          <div className="searchable-select-menu">
            <input
              type="search"
              className="searchable-select-search"
              aria-label={`Search ${label}`}
              placeholder={`Search ${label.toLowerCase()}...`}
              autoComplete="off"
              autoFocus
              value={query}
              onChange={(event) => updateQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setOpen(false);
                if (event.key === "Enter" && filteredOptions.length > 0) {
                  event.preventDefault();
                  setSelectedValue(filteredOptions[0].value);
                  setOpen(false);
                }
              }}
            />
            <ul className="searchable-select-options" id={optionsId} role="listbox" aria-label={`${label} options`}>
              {filteredOptions.map((option) => (
                <li key={option.value}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selectedValue === option.value}
                    onClick={() => {
                      setSelectedValue(option.value);
                      setQuery("");
                      setOpen(false);
                    }}
                  >
                    {option.label}
                  </button>
                </li>
              ))}
              {filteredOptions.length === 0 && <li className="searchable-select-empty">No matching options</li>}
            </ul>
          </div>
        )}
      </div>
      {hint && <small className="incoming-field-hint">{hint}</small>}
    </label>
  );
}

const storageKey = "aspire-erp-parts";
const storageUnavailable = "__aspire_erp_parts_storage_unavailable__";
const storageChangedEvent = "aspire-erp-parts-updated";
const customersStorageKey = "aspire-erp-master-records";
const customersStorageUnavailable = "__aspire_erp_master_storage_unavailable__";
const customersChangedEvent = "aspire-erp-masters-updated";
const assetOwnersStorageKey = "aspire-erp-part-asset-owners";
const assetOwnersStorageUnavailable = "__aspire_erp_part_options_storage_unavailable__";
const assetOwnersChangedEvent = "aspire-erp-part-asset-owners-updated";
const productCategoriesStorageKey = "aspire-erp-product-categories";
const productCategoriesChangedEvent = "aspire-erp-product-categories-updated";
const categoriesStorageKey = "aspire-erp-part-hardware-categories";
const categoriesChangedEvent = "aspire-erp-part-hardware-categories-updated";
const itemNamesStorageKey = "aspire-erp-part-item-names";
const itemNamesChangedEvent = "aspire-erp-part-item-names-updated";
const inventoryCategoriesStorageKey = "aspire-erp-part-inventory-categories";
const inventoryCategoriesChangedEvent = "aspire-erp-part-inventory-categories-updated";
const partNumbersStorageKey = "aspire-erp-part-part-numbers";
const partNumbersChangedEvent = "aspire-erp-part-part-numbers-updated";
const orderingPartNumbersStorageKey = "aspire-erp-part-ordering-part-numbers";
const orderingPartNumbersChangedEvent = "aspire-erp-part-ordering-part-numbers-updated";

function subscribeToParts(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(storageChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(storageChangedEvent, onChange);
  };
}

function getPartsSnapshot() {
  try {
    return getErpValue(storageKey) ?? "[]";
  } catch {
    return storageUnavailable;
  }
}

function getServerPartsSnapshot() {
  return null;
}

function subscribeToMasterData(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(customersChangedEvent, onChange);
  window.addEventListener(assetOwnersChangedEvent, onChange);
  window.addEventListener(productCategoriesChangedEvent, onChange);
  window.addEventListener(categoriesChangedEvent, onChange);
  window.addEventListener(itemNamesChangedEvent, onChange);
  window.addEventListener(inventoryCategoriesChangedEvent, onChange);
  window.addEventListener(partNumbersChangedEvent, onChange);
  window.addEventListener(orderingPartNumbersChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(customersChangedEvent, onChange);
    window.removeEventListener(assetOwnersChangedEvent, onChange);
    window.removeEventListener(productCategoriesChangedEvent, onChange);
    window.removeEventListener(categoriesChangedEvent, onChange);
    window.removeEventListener(itemNamesChangedEvent, onChange);
    window.removeEventListener(inventoryCategoriesChangedEvent, onChange);
    window.removeEventListener(partNumbersChangedEvent, onChange);
    window.removeEventListener(orderingPartNumbersChangedEvent, onChange);
  };
}

function getCustomersSnapshot() {
  try {
    return getErpValue(customersStorageKey) ?? "[]";
  } catch {
    return customersStorageUnavailable;
  }
}

function getAssetOwnersSnapshot() {
  try {
    return getErpValue(assetOwnersStorageKey) ?? "[]";
  } catch {
    return assetOwnersStorageUnavailable;
  }
}

function getProductCategoriesSnapshot() {
  try {
    return getErpValue(productCategoriesStorageKey);
  } catch {
    return assetOwnersStorageUnavailable;
  }
}

function getCategoriesSnapshot() {
  try {
    return getErpValue(categoriesStorageKey) ?? "[]";
  } catch {
    return assetOwnersStorageUnavailable;
  }
}

function getItemNamesSnapshot() {
  try {
    return getErpValue(itemNamesStorageKey);
  } catch {
    return assetOwnersStorageUnavailable;
  }
}

function getInventoryCategoriesSnapshot() {
  try {
    return getErpValue(inventoryCategoriesStorageKey);
  } catch {
    return assetOwnersStorageUnavailable;
  }
}

function getPartNumbersSnapshot() {
  try {
    return getErpValue(partNumbersStorageKey);
  } catch {
    return assetOwnersStorageUnavailable;
  }
}

function getOrderingPartNumbersSnapshot() {
  try {
    return getErpValue(orderingPartNumbersStorageKey);
  } catch {
    return assetOwnersStorageUnavailable;
  }
}

function readOptionList(value: string | null, unavailableSentinel: string, label: string) {
  if (value === unavailableSentinel) return { options: [] as string[], error: `${label} data is unavailable. Check browser storage and try again.` };
  try {
    const parsed: unknown = JSON.parse(value ?? "[]");
    if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === "string" && item.trim().length > 0)) {
      throw new Error(`Invalid ${label}`);
    }
    return { options: parsed as string[], error: "" };
  } catch {
    return { options: [] as string[], error: `Saved ${label} data has an invalid format. Fix the master list before adding parts.` };
  }
}

export default function PartsPage() {
  const canAdd = useErpPermission("parts", "add");
  const canEdit = useErpPermission("parts", "edit");
  const canDelete = useErpPermission("parts", "delete");
  const snapshot = useSyncExternalStore(subscribeToParts, getPartsSnapshot, getServerPartsSnapshot);
  const masterDataSnapshot = useSyncExternalStore(subscribeToMasterData, getCustomersSnapshot, getServerPartsSnapshot);
  const assetOwnersSnapshot = useSyncExternalStore(subscribeToMasterData, getAssetOwnersSnapshot, getServerPartsSnapshot);
  const productCategoriesSnapshot = useSyncExternalStore(subscribeToMasterData, getProductCategoriesSnapshot, getServerPartsSnapshot);
  const categoriesSnapshot = useSyncExternalStore(subscribeToMasterData, getCategoriesSnapshot, getServerPartsSnapshot);
  const itemNamesSnapshot = useSyncExternalStore(subscribeToMasterData, getItemNamesSnapshot, getServerPartsSnapshot);
  const inventoryCategoriesSnapshot = useSyncExternalStore(subscribeToMasterData, getInventoryCategoriesSnapshot, getServerPartsSnapshot);
  const partNumbersSnapshot = useSyncExternalStore(subscribeToMasterData, getPartNumbersSnapshot, getServerPartsSnapshot);
  const orderingPartNumbersSnapshot = useSyncExternalStore(subscribeToMasterData, getOrderingPartNumbersSnapshot, getServerPartsSnapshot);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPart, setEditingPart] = useState<Part | null>(null);
  const [pendingParts, setPendingParts] = useState<Part[]>([]);
  const [entryFormKey, setEntryFormKey] = useState(0);
  const partRowIds = [0];
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    if (!editorOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setEditorOpen(false);
        setActionError("");
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editorOpen]);

  const loaded = useMemo(() => {
    if (snapshot === null) return { parts: [] as Part[], error: "" };
    if (snapshot === storageUnavailable) {
      return { parts: [] as Part[], error: "Location data is unavailable. Refresh the page and try again." };
    }
    try {
      const parsed: unknown = JSON.parse(snapshot);
      if (!Array.isArray(parsed) || !parsed.every(isPart)) throw new Error("Invalid part records");
      return { parts: parsed, error: "" };
    } catch {
      return { parts: [] as Part[], error: "Saved parts data has an invalid format. Contact a Super Admin." };
    }
  }, [snapshot]);

  const customers = useMemo(() => {
    if (masterDataSnapshot === customersStorageUnavailable) return { records: [] as { id: string; name: string; status: string }[], error: "Customer data is unavailable. Check browser storage and try again." };
    try {
      const parsed: unknown = JSON.parse(masterDataSnapshot ?? "[]");
      if (!Array.isArray(parsed)) throw new Error("Invalid customer records");
      const customerRecords = parsed.filter((record): record is Record<string, unknown> => Boolean(record) && typeof record === "object" && (record as Record<string, unknown>).kind === "customer");
      if (!customerRecords.every((record) => typeof record.id === "string" && typeof record.name === "string" && (record.status === "Active" || record.status === "Inactive"))) {
        throw new Error("Invalid customer records");
      }
      return {
        records: customerRecords.map((record) => ({ id: record.id as string, name: record.name as string, status: record.status as string })),
        error: "",
      };
    } catch {
      return { records: [] as { id: string; name: string; status: string }[], error: "Saved customer data has an invalid format. Fix the customer records before adding parts." };
    }
  }, [masterDataSnapshot]);

  const assetOwners = useMemo(
    () => readOptionList(assetOwnersSnapshot, assetOwnersStorageUnavailable, "asset owner"),
    [assetOwnersSnapshot],
  );
  const productCategories = useMemo(
    () => readOptionList(productCategoriesSnapshot, assetOwnersStorageUnavailable, "product category"),
    [productCategoriesSnapshot],
  );
  const hardwareCategories = useMemo(
    () => readOptionList(categoriesSnapshot, assetOwnersStorageUnavailable, "hardware category"),
    [categoriesSnapshot],
  );
  const itemNames = useMemo(
    () => readOptionList(itemNamesSnapshot, assetOwnersStorageUnavailable, "item name"),
    [itemNamesSnapshot],
  );
  const inventoryCategories = useMemo(
    () => readOptionList(inventoryCategoriesSnapshot, assetOwnersStorageUnavailable, "inventory category"),
    [inventoryCategoriesSnapshot],
  );
  const partNumbers = useMemo(
    () => readOptionList(partNumbersSnapshot, assetOwnersStorageUnavailable, "Part No."),
    [partNumbersSnapshot],
  );
  const orderingPartNumbers = useMemo(
    () => readOptionList(orderingPartNumbersSnapshot, assetOwnersStorageUnavailable, "Order Part No."),
    [orderingPartNumbersSnapshot],
  );

  const categories = useMemo(
    () => [...new Set([...hardwareCategories.options, ...loaded.parts.map((part) => part.hardwareCategory)])].sort((left, right) => left.localeCompare(right)),
    [hardwareCategories.options, loaded.parts],
  );
  const query = search.trim().toLowerCase();
  const visibleParts = loaded.parts
    .filter((part) => !categoryFilter || part.hardwareCategory === categoryFilter)
    .filter((part) => !query || [
      part.customerName,
      part.assetOwnerName,
      part.hardwareCategory,
      part.productCategory ?? "",
      part.inventoryCategory ?? "",
      part.itemName,
      part.itemDescription,
      part.partNo,
      part.orderingPartNo ?? "",
    ].some((value) => value.toLowerCase().includes(query)))
    .sort((left, right) => left.itemName.localeCompare(right.itemName));

  function openNewPart() {
    setActionError("");
    setEditingPart(null);
    setPendingParts([]);
    setEntryFormKey(0);
    setEditorOpen(true);
  }

  function buildPartEntry(formData: FormData): { part?: Part; error?: string } {
    const getValue = (field: string) => String(formData.get(field) ?? "").trim();
    const requiredFields = [
      "customerId",
      "assetOwnerName",
      "hardwareCategory",
      "productCategory",
      "inventoryCategory",
      "itemName",
      "partNo",
      "orderingPartNo",
      "itemDescription",
    ];
    if (requiredFields.some((field) => !getValue(field))) {
      return { error: "Complete every required field before adding this part." };
    }

    const customerId = getValue("customerId");
    const selectedCustomer = customers.records.find((customer) => customer.id === customerId);
    const isLegacyCustomer = Boolean(editingPart && !editingPart.customerId && customerId === editingPart.customerName);
    if ((!selectedCustomer && !isLegacyCustomer) || (selectedCustomer && selectedCustomer.status !== "Active" && customerId !== editingPart?.customerId)) {
      return { error: "Select a customer from the Customer Master list." };
    }

    const assetOwnerName = getValue("assetOwnerName");
    if (!assetOwners.options.includes(assetOwnerName) && assetOwnerName !== editingPart?.assetOwnerName) {
      return { error: "Select an asset owner from the Asset Owner Name master list." };
    }
    const hardwareCategory = getValue("hardwareCategory");
    if (!hardwareCategories.options.includes(hardwareCategory) && hardwareCategory !== editingPart?.hardwareCategory) {
      return { error: "Select a hardware category from the Hardware Category master list." };
    }
    const productCategory = getValue("productCategory");
    if (productCategory && !productCategories.options.includes(productCategory) && productCategory !== editingPart?.productCategory) {
      return { error: "Select a product category from the Product Category master list." };
    }
    const inventoryCategory = getValue("inventoryCategory");
    if (!inventoryCategories.options.includes(inventoryCategory) && inventoryCategory !== editingPart?.inventoryCategory) {
      return { error: "Select an inventory category from the Inventory Category master list." };
    }
    const itemName = getValue("itemName");
    if (!itemNames.options.includes(itemName) && itemName !== editingPart?.itemName) {
      return { error: "Select an item name from the Item Name master list." };
    }
    const partNo = getValue("partNo");
    if (!partNumbers.options.includes(partNo) && partNo !== editingPart?.partNo) {
      return { error: "Select a part number from the Part No. master list." };
    }
    const orderingPartNo = getValue("orderingPartNo");
    if (!orderingPartNumbers.options.includes(orderingPartNo) && orderingPartNo !== editingPart?.orderingPartNo) {
      return { error: "Select an order part number from the Order Part No. master list." };
    }

    return {
      part: {
        id: editingPart?.id ?? createErpObjectId(),
        ...(selectedCustomer ? { customerId: selectedCustomer.id } : {}),
        customerName: selectedCustomer?.name ?? editingPart?.customerName ?? "",
        assetOwnerName,
        hardwareCategory,
        ...(productCategory ? { productCategory } : {}),
        inventoryCategory,
        itemName,
        itemDescription: getValue("itemDescription"),
        partNo,
        orderingPartNo,
      },
    };
  }

  function addPartEntry(form: HTMLFormElement | null) {
    if (!form) return;
    const result = buildPartEntry(new FormData(form));
    const part = result.part;
    if (!part) {
      setActionError(result.error ?? "This part entry is invalid.");
      return;
    }
    setPendingParts((parts) => [...parts, part]);
    setEntryFormKey((key) => key + 1);
    setActionError("");
  }

  async function savePart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editingPart ? !canEdit : !canAdd) return;
    const formData = new FormData(event.currentTarget);
    let nextParts: Part[];
    if (editingPart) {
      const result = buildPartEntry(formData);
      const part = result.part;
      if (!part) {
        setActionError(result.error ?? "This part entry is invalid.");
        return;
      }
      nextParts = loaded.parts.map((item) => item.id === editingPart.id ? part : item);
    } else {
      const hasUnqueuedValues = [...formData.values()].some((value) => String(value).trim());
      if (hasUnqueuedValues) {
        setActionError("Use the add button to add the current entry to the list before saving.");
        return;
      }
      if (pendingParts.length === 0) {
        setActionError("Add at least one part entry before saving.");
        return;
      }
      nextParts = [...pendingParts, ...loaded.parts];
    }

    try {
      await setErpValue(storageKey, JSON.stringify(nextParts));
      setActionError("");
      setEditorOpen(false);
      window.dispatchEvent(new Event(storageChangedEvent));
    } catch {
      setActionError("Your part could not be saved to this location. Check your connection and try again.");
    }
  }

  async function deletePart(part: Part) {
    if (!canDelete) return;
    if (!window.confirm(`Delete part ${part.partNo}? This cannot be undone.`)) return;
    try {
      await setErpValue(storageKey, JSON.stringify(loaded.parts.filter((item) => item.id !== part.id)));
      setActionError("");
      window.dispatchEvent(new Event(storageChangedEvent));
    } catch {
      setActionError("This part could not be deleted from this location. Check your connection and try again.");
    }
  }

  const storageError = actionError || loaded.error || customers.error || assetOwners.error || productCategories.error || hardwareCategories.error || itemNames.error || inventoryCategories.error || partNumbers.error || orderingPartNumbers.error;
  const activeCustomers = customers.records.filter((customer) => customer.status === "Active");
  const customerOptions = [
    ...activeCustomers.map((customer) => ({ value: customer.id, label: customer.name })),
    ...(editingPart?.customerId
      && !activeCustomers.some((customer) => customer.id === editingPart.customerId)
      && customers.records.find((customer) => customer.id === editingPart.customerId)
      ? [{ value: editingPart.customerId, label: `${customers.records.find((customer) => customer.id === editingPart.customerId)?.name ?? editingPart.customerName} (inactive)` }]
      : []),
    ...(!editingPart?.customerId && editingPart && !customers.records.some((customer) => customer.name === editingPart.customerName)
      ? [{ value: editingPart.customerName, label: `${editingPart.customerName} (saved value)` }]
      : []),
  ];
  const assetOwnerOptions = [
    ...assetOwners.options.map((owner) => ({ value: owner, label: owner })),
    ...(editingPart?.assetOwnerName && !assetOwners.options.includes(editingPart.assetOwnerName)
      ? [{ value: editingPart.assetOwnerName, label: `${editingPart.assetOwnerName} (saved value)` }]
      : []),
  ];
  const hardwareCategoryOptions = [
    ...hardwareCategories.options.map((category) => ({ value: category, label: category })),
    ...(editingPart?.hardwareCategory && !hardwareCategories.options.includes(editingPart.hardwareCategory)
      ? [{ value: editingPart.hardwareCategory, label: `${editingPart.hardwareCategory} (saved value)` }]
      : []),
  ];
  const productCategoryOptions = [
    ...productCategories.options.map((category) => ({ value: category, label: category })),
    ...(editingPart?.productCategory && !productCategories.options.includes(editingPart.productCategory)
      ? [{ value: editingPart.productCategory, label: `${editingPart.productCategory} (saved value)` }]
      : []),
  ];
  const itemNameOptions = [
    ...itemNames.options.map((itemName) => ({ value: itemName, label: itemName })),
    ...(editingPart?.itemName && !itemNames.options.includes(editingPart.itemName)
      ? [{ value: editingPart.itemName, label: `${editingPart.itemName} (saved value)` }]
      : []),
  ];
  const inventoryCategoryOptions = [
    ...inventoryCategories.options.map((category) => ({ value: category, label: category })),
    ...(editingPart?.inventoryCategory && !inventoryCategories.options.includes(editingPart.inventoryCategory)
      ? [{ value: editingPart.inventoryCategory, label: `${editingPart.inventoryCategory} (saved value)` }]
      : []),
  ];
  const partNumberOptions = [
    ...partNumbers.options.map((partNumber) => ({ value: partNumber, label: partNumber })),
    ...(editingPart?.partNo && !partNumbers.options.includes(editingPart.partNo)
      ? [{ value: editingPart.partNo, label: `${editingPart.partNo} (saved value)` }]
      : []),
  ];
  const orderingPartNumberOptions = [
    ...orderingPartNumbers.options.map((partNumber) => ({ value: partNumber, label: partNumber })),
    ...(editingPart?.orderingPartNo && !orderingPartNumbers.options.includes(editingPart.orderingPartNo)
      ? [{ value: editingPart.orderingPartNo, label: `${editingPart.orderingPartNo} (saved value)` }]
      : []),
  ];

  return (
    <main className="dashboard-shell">
      <aside className="sidebar">
        <Link href="/" className="sidebar-brand" aria-label="Aspire ERP home">
          <Image src="/aspire-logo.png" alt="Aspire Infocom Technology" width={768} height={768} className="sidebar-logo" priority />
        </Link>
        <div className="workspace-switcher">
          <span className="workspace-avatar">A</span>
          <span className="workspace-name"><b>Aspire Infocom</b><small>Enterprise workspace</small></span>
          <span className="workspace-chevron" aria-hidden="true">⌄</span>
        </div>
        <span className="sidebar-section-label">WORKSPACE</span>
        <nav className="sidebar-nav" aria-label="Main navigation">
          <details className="sidebar-nav-group" open>
            <summary className="nav-item active" data-label="Master" aria-current="page">
              <span className="nav-icon" aria-hidden="true">▦</span>Master<span className="nav-group-chevron" aria-hidden="true">⌄</span>
            </summary>
            <div className="sidebar-subnav" aria-label="Master submenu">
              <Link className="nav-subitem" href="/masters/resources" data-label="Add Resource"><span aria-hidden="true">＋</span>Add Resource</Link>
              <Link className="nav-subitem" href="/masters/customers" data-label="Add Customer"><span aria-hidden="true">＋</span>Add Customer</Link>
              <Link className="nav-subitem active" href="/masters/parts" data-label="Parts" aria-current="page"><span aria-hidden="true">▤</span>Parts</Link>
              <Link className="nav-subitem" href="/masters/part-numbers" data-label="Part No."><span aria-hidden="true">#</span>Part No.</Link>
              <Link className="nav-subitem" href="/masters/order-part-numbers" data-label="Order Part No."><span aria-hidden="true">≡</span>Order Part No.</Link>
              <Link className="nav-subitem" href="/masters/asset-owners" data-label="Asset Owner Name"><span aria-hidden="true">♙</span>Asset Owner Name</Link>
              <Link className="nav-subitem" href="/masters/hardware-categories" data-label="Hardware Category"><span aria-hidden="true">▦</span>Hardware Category</Link>
              <Link className="nav-subitem" href="/masters/item-names" data-label="Item Name"><span aria-hidden="true">▧</span>Item Name</Link>
              <Link className="nav-subitem" href="/masters/inventory-categories" data-label="Inventory Category"><span aria-hidden="true">▦</span>Inventory Category</Link>
              <Link className="nav-subitem" href="/masters/warehouse-columns" data-label="Warehouse Columns"><span aria-hidden="true">▤</span>Warehouse Columns</Link>
              <Link className="nav-subitem" href="/masters/incoming-part-statuses" data-label="Incoming Part Status"><span aria-hidden="true">✓</span>Incoming Part Status</Link>
            </div>
          </details>
          <Link className="nav-item" href="/dashboard#overview" data-label="Inword"><span className="nav-icon" aria-hidden="true">▤</span>Inword</Link>
          <Link className="nav-item" href="/dashboard#overview" data-label="Outword"><span className="nav-icon" aria-hidden="true">▧</span>Outword</Link>
          <Link className="nav-item" href="/dashboard#overview" data-label="MIS"><span className="nav-icon" aria-hidden="true">▥</span>MIS</Link>
        </nav>
      </aside>

      <section className="dashboard-main">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span>/</span><span>Master</span><span>/</span><b>Parts</b></div>
          <div className="topbar-actions"><span className="topbar-avatar">AK</span></div>
        </header>

        <div className="dashboard-content parts-content">
          {storageError && !editorOpen && <div className="storage-notice" role="alert">{storageError}</div>}

          <section className="parts-list-section master-directory-table" aria-label="Parts list">
            <div className="parts-list-heading">
              <h2>
                <span className="master-directory-title">
                  <span className="master-directory-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="m12 3.8 8 4.1v8.2l-8 4.1-8-4.1V7.9l8-4.1Z" /><path d="M4 7.9 12 12l8-4.1M12 12v8.2" /></svg></span>
                  <span>Parts list</span>
                </span>
              </h2>
              <label className="transaction-search master-directory-search parts-heading-search">
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></svg>
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search parts..." aria-label="Search parts" />
              </label>
              <label className="parts-category-filter"><span>Hardware category</span>
                <select aria-label="Filter by hardware category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
                  <option value="">All categories</option>
                  {categories.map((category) => <option key={category} value={category}>{category}</option>)}
                </select>
              </label>
              {canAdd && <button className="account-action income-action master-directory-add parts-heading-add" onClick={openNewPart} disabled={editorOpen}><span>＋</span> Add part</button>}
            </div>
            {editorOpen && (
              <div className="entry-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { setEditorOpen(false); setActionError(""); } }}>
                <section className="entry-modal parts-entry-modal" role="dialog" aria-modal="true" aria-labelledby="part-inline-title">
                  <div className="entry-modal-heading">
                    <div className="customer-master-heading">
                      <span className="customer-master-heading-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none"><path d="m12 3.8 8 4.1v8.2l-8 4.1-8-4.1V7.9l8-4.1Z" /><path d="M4 7.9 12 12l8-4.1M12 12v8.2" /></svg>
                      </span>
                      <div className="customer-master-heading-copy">
                        <span className="eyebrow">PARTS MASTER</span>
                        <h2 id="part-inline-title">{editingPart ? "Edit part" : "Add part"}</h2>
                        <p>{editingPart ? "Update the customer, classification, and part-number details." : "Add part entries one at a time, then save them together."}</p>
                      </div>
                    </div>
                    <button type="button" className="modal-close" onClick={() => { setEditorOpen(false); setActionError(""); }} aria-label="Close dialog">×</button>
                  </div>
                  {storageError && <div className="storage-notice master-option-dialog-error" role="alert">{storageError}</div>}
                  <form key={entryFormKey} className="entry-form part-form parts-inline-form parts-modal-form" onSubmit={savePart}>
                    {partRowIds.map((rowId) => (
                      <div className="part-batch-entry" key={rowId}>
                        <div className="part-batch-heading">
                          <strong>{editingPart ? "Part details" : `Part ${pendingParts.length + 1}`}</strong>
                        </div>
                        <div className="form-field-row">
                          <SearchableSelect
                            name="customerId"
                            idSuffix={String(rowId)}
                            label="Customer name"
                            options={customerOptions}
                            defaultValue={editingPart?.customerId ?? customers.records.find((customer) => customer.name === editingPart?.customerName)?.id ?? (editingPart && !customers.records.some((customer) => customer.name === editingPart.customerName) ? editingPart.customerName : "")}
                            disabled={customers.error !== "" || customerOptions.length === 0}
                            hint={activeCustomers.length === 0 && !customers.error ? <>Add an active customer in <Link href="/masters/customers">Customer Master</Link> to continue.</> : undefined}
                          />
                          <SearchableSelect
                            name="assetOwnerName"
                            idSuffix={String(rowId)}
                            label="Asset owner name"
                            options={assetOwnerOptions}
                            defaultValue={editingPart?.assetOwnerName ?? ""}
                            disabled={assetOwners.error !== "" || assetOwnerOptions.length === 0}
                            hint={assetOwners.options.length === 0 && !assetOwners.error ? <>Add an asset owner in <Link href="/masters/asset-owners">Asset Owner Name Master</Link>.</> : undefined}
                          />
                        </div>
                        <div className="form-field-row">
                          <SearchableSelect
                            name="hardwareCategory"
                            idSuffix={String(rowId)}
                            label="Hardware category"
                            options={hardwareCategoryOptions}
                            defaultValue={editingPart?.hardwareCategory ?? ""}
                            disabled={hardwareCategories.error !== "" || hardwareCategoryOptions.length === 0}
                            hint={hardwareCategories.options.length === 0 && !hardwareCategories.error ? <>Add a category in <Link href="/masters/hardware-categories">Hardware Category Master</Link>.</> : undefined}
                          />
                          <SearchableSelect
                            name="inventoryCategory"
                            idSuffix={String(rowId)}
                            label="Inventory category"
                            options={inventoryCategoryOptions}
                            defaultValue={editingPart?.inventoryCategory ?? ""}
                            disabled={inventoryCategories.error !== "" || inventoryCategoryOptions.length === 0}
                            hint={inventoryCategories.options.length === 0 && !inventoryCategories.error ? <>Add a category in <Link href="/masters/inventory-categories">Inventory Category Master</Link>.</> : undefined}
                          />
                        </div>
                        <div className="form-field-row">
                          <SearchableSelect
                            name="productCategory"
                            idSuffix={String(rowId)}
                            label="Product category"
                            options={productCategoryOptions}
                            defaultValue={editingPart?.productCategory ?? ""}
                            disabled={productCategories.error !== "" || productCategoryOptions.length === 0}
                            hint={productCategories.options.length === 0 && !productCategories.error ? <>Add a product category in <Link href="/masters/product-categories">Product Category Master</Link>.</> : undefined}
                          />
                          <span />
                        </div>
                        <div className="form-field-row">
                          <SearchableSelect
                            name="itemName"
                            idSuffix={String(rowId)}
                            label="Item name"
                            options={itemNameOptions}
                            defaultValue={editingPart?.itemName ?? ""}
                            disabled={itemNames.error !== "" || itemNameOptions.length === 0}
                            hint={itemNames.options.length === 0 && !itemNames.error ? <>Add an item name in <Link href="/masters/item-names">Item Name Master</Link>.</> : undefined}
                          />
                          <SearchableSelect
                            name="partNo"
                            idSuffix={String(rowId)}
                            label="Part no."
                            options={partNumberOptions}
                            defaultValue={editingPart?.partNo ?? ""}
                            disabled={partNumbers.error !== "" || partNumberOptions.length === 0}
                            hint={partNumbers.options.length === 0 && !partNumbers.error ? <>Add a part number in <Link href="/masters/part-numbers">Part No. Master</Link>.</> : undefined}
                          />
                        </div>
                        <SearchableSelect
                          name="orderingPartNo"
                          idSuffix={String(rowId)}
                          label="Order part no."
                          options={orderingPartNumberOptions}
                          defaultValue={editingPart?.orderingPartNo ?? ""}
                          disabled={orderingPartNumbers.error !== "" || orderingPartNumberOptions.length === 0}
                          hint={orderingPartNumbers.options.length === 0 && !orderingPartNumbers.error ? <>Add an order part number in <Link href="/masters/order-part-numbers">Order Part No. Master</Link>.</> : undefined}
                          className="parts-ordering-field"
                        />
                        <label className="form-field parts-inline-wide parts-description-field"><span>Item description <b>*</b></span><textarea name="itemDescription" defaultValue={editingPart?.itemDescription ?? ""} maxLength={500} rows={2} required={Boolean(editingPart)} /></label>
                      </div>
                    ))}
                    {!editingPart && <button type="button" className="parts-add-row" onClick={(event) => addPartEntry(event.currentTarget.form)}>{pendingParts.length === 0 ? "＋ Add to list" : "＋ Add one more"}</button>}
                    {!editingPart && pendingParts.length > 0 && (
                      <section className="parts-pending-list" aria-label="Part entries to save">
                        <strong className="parts-pending-list-heading">{pendingParts.length} {pendingParts.length === 1 ? "part entry" : "part entries"} ready to save</strong>
                        <ul>
                          {pendingParts.map((part, index) => (
                            <li key={part.id}>
                              <span className="parts-pending-index">{index + 1}</span>
                              <div className="parts-pending-entry-copy">
                                <strong>{part.itemName}</strong>
                                <span>{part.partNo} → {part.orderingPartNo}</span>
                                <small>{[part.customerName, part.assetOwnerName, part.hardwareCategory, part.inventoryCategory].join(" · ")}</small>
                                <p>{part.itemDescription}</p>
                              </div>
                              <button type="button" aria-label={`Remove ${part.itemName} entry`} onClick={() => { setPendingParts((parts) => parts.filter((item) => item.id !== part.id)); setActionError(""); }}>Remove</button>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                    <div className="entry-form-actions"><button type="button" className="cancel-entry" onClick={() => { setEditorOpen(false); setActionError(""); }}>Cancel</button><button type="submit" className="save-entry">{editingPart ? "Save changes" : `Save ${pendingParts.length} ${pendingParts.length === 1 ? "part" : "parts"}`}</button></div>
                  </form>
                </section>
              </div>
            )}
            <div className="orders-table-wrap parts-table-wrap">
              <table className="orders-table parts-table">
                <thead><tr><th>CUSTOMER</th><th>ASSET OWNER</th><th>HARDWARE CATEGORY</th><th>INVENTORY CATEGORY</th><th>ITEM / DESCRIPTION</th><th>PART NO.</th><th>ORDER PART NO.</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
                <tbody>
                  {visibleParts.map((part) => (
                    <tr key={part.id}>
                      <td>{customers.records.find((customer) => customer.id === part.customerId)?.name ?? part.customerName}</td>
                      <td>{part.assetOwnerName}</td>
                      <td>{part.hardwareCategory}</td>
                      <td>{part.inventoryCategory || "—"}</td>
                      <td><span className="part-item-name">{part.itemName}</span><small className="part-item-description">{part.itemDescription || "No description"}</small></td>
                      <td className="part-number">{part.partNo}</td>
                      <td className="part-ordering-number">{part.orderingPartNo || "—"}</td>
                      <td className="entry-actions">{canEdit && <button onClick={() => { setActionError(""); setEditingPart(part); setPendingParts([]); setEntryFormKey(0); setEditorOpen(true); }}>Edit</button>}{canDelete && <button onClick={() => deletePart(part)}>Delete</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {visibleParts.length === 0 && (
                <div className="transactions-empty">
                  <span className="empty-ledger-icon">▤</span>
                  <strong>{loaded.parts.length === 0 ? "No parts yet" : "No matching parts"}</strong>
                  <p>{loaded.parts.length === 0 ? "Add a part to start building your parts list." : "Try a different search or hardware category."}</p>
                </div>
              )}
            </div>
            <div className="transactions-footer"><span>Showing {visibleParts.length} of {loaded.parts.length} parts</span><span>Parts are saved to this location</span></div>
          </section>
          <footer className="dashboard-footer"><span>© 2026 Aspire Infocom Technology</span><span>All systems operational <i /></span></footer>
        </div>
      </section>

    </main>
  );
}
