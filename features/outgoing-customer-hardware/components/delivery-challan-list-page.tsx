"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useErpPermission } from "@/components/layout/erp-data-provider";
import {
  getIncomingSnapshot,
  getOutgoingSnapshot,
  getServerSnapshot,
  subscribeToIncoming,
  subscribeToOutgoing,
  INCOMING_STORAGE_UNAVAILABLE,
  OUTGOING_STORAGE_UNAVAILABLE,
} from "@/features/incoming-material/services/material-api";
import {
  isSerialShipment,
  normalizeIncomingMaterial,
  type IncomingMaterial,
  type SerialShipment,
} from "@/features/incoming-material/models/incoming-material";
import {
  isOutgoingMaterial,
  type OutgoingMaterial,
} from "@/features/outgoing-customer-hardware/models/outgoing-material";
import DeliveryChallanDocument, {
  createDeliveryChallanLines,
} from "@/features/outgoing-customer-hardware/components/delivery-challan-document";

type ParsedData<T> = {
  records: T[];
  error: string;
};

function parseOutgoingRecords(snapshot: string | null): ParsedData<OutgoingMaterial | SerialShipment> {
  if (snapshot === null) return { records: [], error: "" };
  if (snapshot === OUTGOING_STORAGE_UNAVAILABLE) {
    return { records: [], error: "Saved outgoing shipment data is unavailable." };
  }

  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (!Array.isArray(parsed)
      || !parsed.every((record) => isSerialShipment(record) || isOutgoingMaterial(record))) {
      return { records: [], error: "Saved outgoing shipment data has an invalid format." };
    }

    return {
      records: parsed.filter(
        (record): record is OutgoingMaterial | SerialShipment =>
          isSerialShipment(record) || isOutgoingMaterial(record),
      ),
      error: "",
    };
  } catch {
    return { records: [], error: "Saved outgoing shipment data could not be read." };
  }
}

function parseIncomingRecords(snapshot: string | null): ParsedData<IncomingMaterial> {
  if (snapshot === null) return { records: [], error: "" };
  if (snapshot === INCOMING_STORAGE_UNAVAILABLE) {
    return { records: [], error: "Saved inward data is unavailable." };
  }

  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (!Array.isArray(parsed)) {
      return { records: [], error: "Saved inward data has an invalid format." };
    }

    const records = parsed.map(normalizeIncomingMaterial);
    if (!records.every((record): record is IncomingMaterial => record !== null)) {
      return { records: [], error: "Saved inward data has an invalid format." };
    }
    return { records, error: "" };
  } catch {
    return { records: [], error: "Saved inward data could not be read." };
  }
}

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

export default function DeliveryChallanListPage() {
  const canViewOutgoing = useErpPermission("outgoing-customer-hardware", "view");
  const outgoingSnapshot = useSyncExternalStore(
    subscribeToOutgoing,
    getOutgoingSnapshot,
    getServerSnapshot,
  );
  const incomingSnapshot = useSyncExternalStore(
    subscribeToIncoming,
    getIncomingSnapshot,
    getServerSnapshot,
  );
  const [search, setSearch] = useState("");
  const [selectedRecord, setSelectedRecord] = useState<OutgoingMaterial | null>(null);

  const outgoingData = useMemo(() => parseOutgoingRecords(outgoingSnapshot), [outgoingSnapshot]);
  const incomingData = useMemo(() => parseIncomingRecords(incomingSnapshot), [incomingSnapshot]);
  const deliveryChallans = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const recordsByDcNo = new Map<string, OutgoingMaterial>();

    for (const record of outgoingData.records) {
      if (!isOutgoingMaterial(record) || !record.dcNo.trim()) continue;

      const matchesSearch = !query || [
        record.dcNo,
        record.dcDate,
        record.outgoingTicketNo,
        record.project,
        record.issuedTo,
        ...record.items.flatMap((item) => [
          item.ticketNo ?? "",
          item.partNo,
          item.orderingPartNo,
          item.itemName,
          item.inwardTicketNo,
          ...item.serialNumbers,
        ]),
      ].some((value) => value.toLocaleLowerCase().includes(query));
      if (!matchesSearch) continue;

      const dcKey = record.dcNo.trim().toLocaleLowerCase();
      const existing = recordsByDcNo.get(dcKey);
      if (!existing || record.createdAt.localeCompare(existing.createdAt) > 0) {
        recordsByDcNo.set(dcKey, record);
      }
    }

    return [...recordsByDcNo.values()].sort((left, right) =>
      right.dcDate.localeCompare(left.dcDate)
      || right.createdAt.localeCompare(left.createdAt),
    );
  }, [outgoingData.records, search]);

  if (!canViewOutgoing) {
    return (
      <main className="workspace-access-denied" role="alert">
        <span className="eyebrow">ACCESS RESTRICTED</span>
        <h1>You do not have access to this module</h1>
        <p>Ask a Super Admin to update your module permissions.</p>
      </main>
    );
  }

  const dataError = outgoingData.error || incomingData.error;

  return (
    <main className="dashboard-shell">
      <section className="dashboard-main">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span><span>/</span><span>Outword</span><span>/</span><b>Download DC</b>
          </div>
        </header>
        <div className="dashboard-content incoming-material-content incoming-material-workspace outgoing-material-workspace">
          <div className="incoming-page-titlebar">
            <h1>Download DC</h1>
            <span className="incoming-saved-count">{deliveryChallans.length} DC(s)</span>
          </div>

          {dataError && (
            <div className="incoming-side-alert is-error" role="alert">{dataError}</div>
          )}

          <section className="incoming-common-panel" aria-label="Delivery challan search">
            <div className="dc-list-controls">
              <label className="dc-list-search">
                <span>Search delivery challans</span>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Search delivery challans"
                  placeholder="DC number, ticket, part, item, project, or serial"
                />
              </label>
            </div>
          </section>

          <section className="incoming-common-panel" aria-label="Saved delivery challans">
            <div className="incoming-preview-scroll">
              <table className="incoming-preview-table">
                <thead>
                  <tr>
                    <th>DC No.</th>
                    <th>DC Date</th>
                    <th>Ticket No.</th>
                    <th>Part No.</th>
                    <th>Item Name</th>
                    <th>Qty</th>
                    <th>Unit Price</th>
                    <th>Line Amount</th>
                    <th>DC Total</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {deliveryChallans.flatMap((record) => {
                    const rowSpan = Math.max(record.items.length, 1);
                    const items = record.items.length > 0 ? record.items : [null];
                    return items.map((item, index) => (
                      <tr key={`${record.dcNo.trim().toLocaleLowerCase()}-${item?.partId ?? "empty"}-${index}`}>
                        {index === 0 && (
                          <>
                            <td rowSpan={rowSpan}>{record.dcNo}</td>
                            <td rowSpan={rowSpan}>{record.dcDate || "—"}</td>
                          </>
                        )}
                        <td>{item?.ticketNo || record.outgoingTicketNo || "—"}</td>
                        <td>{item?.partNo || item?.orderingPartNo || "—"}</td>
                        <td>{item?.itemName || "—"}</td>
                        <td>{item?.quantity ?? "—"}</td>
                        <td>{item ? currencyFormatter.format(item.rate) : "—"}</td>
                        <td>{item ? currencyFormatter.format(item.amount) : "—"}</td>
                        {index === 0 && (
                          <>
                            <td rowSpan={rowSpan}>{currencyFormatter.format(record.totalAmount)}</td>
                            <td rowSpan={rowSpan} className="dc-list-action-cell">
                              <button
                                type="button"
                                className="dc-list-download-action"
                                onClick={() => setSelectedRecord(record)}
                                title="Preview and print or save this delivery challan"
                              >
                                Download DC
                              </button>
                            </td>
                          </>
                        )}
                      </tr>
                    ));
                  })}
                  {deliveryChallans.length === 0 && (
                    <tr><td colSpan={10}>No delivery challans match your search.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {selectedRecord && (
            <div className="dc-preview-backdrop">
              <section className="dc-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="dc-preview-heading">
                <div className="dc-preview-toolbar">
                  <h2 id="dc-preview-heading">Delivery Challan Preview</h2>
                  <div>
                    <button type="button" className="dc-preview-print" onClick={() => window.print()}>
                      Print / Save as PDF
                    </button>
                    <button type="button" className="dc-preview-close" onClick={() => setSelectedRecord(null)}>
                      Close
                    </button>
                  </div>
                </div>
                <DeliveryChallanDocument
                  record={selectedRecord}
                  preparedBy={selectedRecord.createdBy}
                  lines={createDeliveryChallanLines(
                    selectedRecord.items,
                    (item) => incomingData.records.find(
                      (incoming) => incoming.id === item.inwardId && incoming.partId === item.partId,
                    )?.inwPartStatus,
                  )}
                />
              </section>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
