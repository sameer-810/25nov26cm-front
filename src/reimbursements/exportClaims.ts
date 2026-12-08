// Excel and PDF downloads. Imported only when a download is asked for.
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import { dateTime, day, money, statusOf } from "./lib";

export interface ExportRow {
  requestNo: string; title: string; category: string; amount: number; status: string; requester: string; approvers: string;
  expenseDate: string | null; submittedAt: string; decidedBy: string; decidedAt: string | null; paidBy: string;
  paidAt: string | null; reference: string; remarks: string; reason: string;
}

// A cell starting with = + - @ would run as a formula in Excel.
const safe = (text: string) => (/^[=+\-@\t\r]/.test(text) ? `'${text}` : text);

export function downloadExcel(rows: ExportRow[]) {
  const sheet = XLSX.utils.json_to_sheet(rows.map((r) => ({
    "Request ID": r.requestNo, Title: safe(r.title), Category: safe(r.category), "Amount (INR)": r.amount, Status: statusOf(r.status),
    Requester: safe(r.requester), Approvers: safe(r.approvers), "Expense date": day(r.expenseDate), Submitted: dateTime(r.submittedAt),
    "Decided by": safe(r.decidedBy), "Decided at": dateTime(r.decidedAt), "Paid by": safe(r.paidBy), "Paid at": dateTime(r.paidAt),
    "Payment reference": safe(r.reference), Remarks: safe(r.remarks), "Rejection reason": safe(r.reason),
  })));
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Reimbursements");
  XLSX.writeFile(book, "reimbursements.xlsx");
}

export function downloadPdf(rows: ExportRow[]) {
  const doc = new jsPDF({ orientation: "landscape" });
  const columns: [string, number, (r: ExportRow) => string][] = [
    ["ID", 24, (r) => r.requestNo], ["Title", 55, (r) => r.title], ["Requester", 38, (r) => r.requester],
    ["Category", 28, (r) => r.category], ["Amount", 28, (r) => money(r.amount).replace("₹", "Rs ")],
    ["Status", 22, (r) => statusOf(r.status)], ["Expense", 28, (r) => day(r.expenseDate)], ["Paid", 28, (r) => day(r.paidAt)],
  ];
  let y = 0;
  const line = (cells: string[], bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    let x = 10;
    cells.forEach((cell, i) => {
      doc.text(String(doc.splitTextToSize(cell || "—", columns[i][1] - 2)[0]), x, y);
      x += columns[i][1];
    });
    y += 7;
  };
  const newPage = () => { y = 24; line(columns.map(([title]) => title), true); };
  doc.setFontSize(14);
  doc.text(`Reimbursements (${rows.length})`, 10, 14);
  doc.setFontSize(9);
  newPage();
  for (const row of rows) {
    if (y > 195) { doc.addPage(); newPage(); }
    line(columns.map(([, , value]) => value(row)));
  }
  doc.save("reimbursements.pdf");
}
