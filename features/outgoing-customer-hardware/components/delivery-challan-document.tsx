import Image from "next/image";
import type { OutgoingMaterial, OutgoingMaterialItem } from "@/features/outgoing-customer-hardware/models/outgoing-material";

export type DeliveryChallanLine = {
  partNo: string;
  itemName: string;
  ticketNo?: string;
  repairStatus: string;
  quantity: number;
  amount: number;
};

type DeliveryChallanDocumentProps = {
  record: OutgoingMaterial;
  preparedBy: string;
  lines: DeliveryChallanLine[];
};

function formatChallanDate(value: string) {
  const [year, month, day] = value.split("-");
  return year && month && day ? `${day}-${month}-${year}` : value;
}

function formatChallanAmount(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

export function createDeliveryChallanLines(
  items: OutgoingMaterialItem[],
  getRepairStatus: (item: OutgoingMaterialItem) => string | undefined,
): DeliveryChallanLine[] {
  return items.map((item) => ({
    partNo: item.partNo || item.orderingPartNo || "—",
    itemName: item.itemName || "—",
    ticketNo: item.ticketNo,
    repairStatus: getRepairStatus(item) || "—",
    quantity: item.quantity,
    amount: item.amount,
  }));
}

export default function DeliveryChallanDocument({
  record,
  preparedBy,
  lines,
}: DeliveryChallanDocumentProps) {
  return (
    <article className="dc-challan-paper">
      <header className="dc-challan-brand-row">
        <Image
          src="/aspire-logo.png"
          alt="Aspire Infocom Technology"
          width={768}
          height={768}
          className="dc-challan-logo"
        />
        <div className="dc-company-copy">
          <strong>Aspire Infocom Technology Pvt. Ltd.</strong>
          <span>Plot 682, Ground Floor, Sector 37, Pace City 2, Gurgaon, Haryana – 122001</span>
          <span>GSTIN: 06AATCA9106H1ZG&nbsp; | &nbsp;www.aspireservices.in</span>
        </div>
      </header>

      <h1 className="dc-challan-title">DELIVERY CHALLAN</h1>

      <div className="dc-challan-meta dc-challan-meta-two-column">
        <span><strong>DC No.:</strong> {record.dcNo}</span>
        <span><strong>DC Date:</strong> {formatChallanDate(record.dcDate)}</span>
      </div>

      <div className="dc-address-grid">
        <section className="dc-address-card">
          <h2>From</h2>
          <div>
            <strong>Aspire Infocom Technology Pvt. Ltd.</strong>
            <p>Plot 682, Ground Floor, Sector 37<br />Pace City 2, Gurgaon<br />Haryana – 122001</p>
            <div className="dc-address-contact">
              <strong>GSTIN: 06AATCA9106H1ZG</strong>
              <span>Prepared By: {preparedBy}</span>
            </div>
          </div>
        </section>

        <section className="dc-address-card">
          <h2>To</h2>
          <div>
            <p>{record.address || "—"}</p>
            <div className="dc-address-contact">
              <strong>GST No.: {record.gstNumber || "—"}</strong>
              <span>Contact Person: {record.issuedTo}</span>
              <span>Contact No.: {record.contactNumber}</span>
            </div>
          </div>
        </section>
      </div>

      <div className="dc-challan-table-wrap">
        <table className="dc-challan-table">
          <thead>
            <tr>
              <th>Sr. No.</th>
              <th>Ticket No.</th>
              <th>Part No.</th>
              <th>Item Name</th>
              <th>Repair Status</th>
              <th>Qty</th>
              <th>Total Value</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line, index) => (
              <tr key={`${line.partNo}-${index}`}>
                <td>{index + 1}</td>
                <td>{line.ticketNo || record.outgoingTicketNo || "—"}</td>
                <td>{line.partNo}</td>
                <td>{line.itemName}</td>
                <td>{line.repairStatus}</td>
                <td>{line.quantity}</td>
                <td>{formatChallanAmount(line.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="dc-challan-summary">
        <div><strong>Total Quantity:</strong><b>{record.totalQuantity}</b></div>
        <div><strong>Total Value:</strong><b>{formatChallanAmount(record.totalAmount)}</b></div>
      </div>

      <section className="dc-challan-declaration">
        <h2>Declaration</h2>
        <p>
          The material is received for testing purpose and is being returned after repair.
          This material is not for sale; invoice value is for insurance purpose only.
        </p>
      </section>

      <div className="dc-challan-shipping">
        <div><strong>Courier Name:</strong><span>{record.courier || ""}</span></div>
        <div><strong>AWB No.:</strong><span>{record.awb || ""}</span></div>
        <div><strong>No. of Boxes:</strong><span>{record.numberOfBoxes ?? ""}</span></div>
        <div><strong>Weight:</strong><span>{record.weightKg ? `${record.weightKg} kg` : ""}</span></div>
        <div><strong>Receive Date:</strong><span /></div>
      </div>

      <div className="dc-challan-signatures">
        <section>
          <h2>Received By</h2>
          <div className="dc-signature-line" />
          <span>Name, Signature &amp; Date</span>
        </section>
        <section>
          <h2>For Aspire Infocom Technology</h2>
          <div className="dc-signature-line" />
          <span>Authorized Signatory &amp; Stamp</span>
        </section>
      </div>
    </article>
  );
}
