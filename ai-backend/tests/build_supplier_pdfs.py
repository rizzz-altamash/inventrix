"""Regenerate the synthetic corpus with the locked ReportLab development dependency."""

from io import BytesIO
from pathlib import Path
from textwrap import wrap

from reportlab.pdfgen.canvas import Canvas

OUTPUT = Path(__file__).parent / "fixtures" / "pdfs"
SCOPE = ("Covered orders", [
    ("Order acceptance", "The schedule begins when the supplier confirms the purchase order in writing."),
    ("Exceptions", "A custom order requires a separate signed schedule. Standard terms apply to stocked items only."),
])
QUALITY = ("Incoming inspection", [
    ("Inspection period", "Review the cartons within 48 hours of receipt. Record the lot number and the quantity received."),
    ("Damage reports", "Retain the outer packaging until the supplier confirms the replacement procedure."),
])
RETURNS = ("Returns", [
    ("Return window", "Request a return within 14 calendar days of receipt. Include the purchase order number."),
    ("Exclusions", "Opened packaging is eligible only when the item is defective."),
])
WARRANTY = ("Warranty", [
    ("Coverage", "Manufacturing faults are covered for 12 months from the invoice date."),
    ("Exclusions", "Damage from incorrect installation or storage is excluded."),
])
PAYMENT = ("Payment terms", [
    ("Invoice date", "Payment is due within 30 calendar days of an accepted invoice."),
    ("Disputes", "Separate disputed line items and pay the undisputed balance by the original due date."),
])


def delivery(term):
    return ("Delivery schedule", [
        ("Standard delivery", f"Delivery takes {term} calendar days from written order confirmation."),
        ("Exception", "This period excludes custom orders. Their delivery date must be confirmed separately."),
    ])


def render(supplier, version, applies, pages, *, catalog=False, workspace=False):
    stream = BytesIO()
    pdf = Canvas(stream, pagesize=(460, 480), invariant=1, pageCompression=1)
    kind = "Product catalog" if catalog else "Supply agreement"
    pdf.setTitle(f"{supplier} - {kind} v{version}")
    pdf.setAuthor("Inventrix synthetic fixtures")

    def label(x, y, value, size=11, font="Helvetica", color="#20374A"):
        assert pdf.stringWidth(value, font, size) <= 432 - x
        pdf.setFillColor(color)
        pdf.setFont(font, size)
        pdf.drawString(x, y, value)

    for number, (heading, clauses) in enumerate(pages, 1):
        pdf.setFillColor("#112C42")
        pdf.rect(0, 374, 460, 106, fill=1, stroke=0)
        label(30, 448, f"{kind.upper()}   /   V{version}", 10, "Helvetica-Bold", "#77E0CC")
        label(30, 415, supplier, 23, "Helvetica-Bold", "#FFFFFF")
        label(30, 393, applies, 10, color="#DFECF4")
        label(30, 330, f"Section {number} - {heading}", 19, "Helvetica-Bold")
        y = 292
        for index, (title, text) in enumerate(clauses, 1):
            label(30, y, f"{number}.{index}  {title}", 12, "Helvetica-Bold", "#00685E")
            y -= 23
            if isinstance(text, list):
                for row, line in enumerate(text):
                    pdf.setFillColor("#D5EEE9" if row == 0 else "#F0F5F7")
                    pdf.rect(30, y - 7, 400, 23, fill=1, stroke=0)
                    label(40, y, line, 10, "Courier-Bold" if row == 0 else "Courier")
                    y -= 25
            else:
                for line in wrap(text, width=68):
                    label(30, y, line)
                    y -= 17
            y -= 27
        assert y > 42
        pdf.setStrokeColor("#CAD8E0")
        pdf.line(30, 50, 430, 50)
        label(30, 28, "INVENTRIX" if workspace else "INVENTRIX    /    SYNTHETIC FIXTURE", 9, "Helvetica-Bold", "#486379")
        label(366, 28, f"Page {number} of {len(pages)}", 9)
        pdf.showPage()
    pdf.save()
    return stream.getvalue()


def corpus():
    for version, days in [(1, 6), (2, 10)]:
        yield f"northstar-v{version}.pdf", render(
            "Northstar Components", version, "SKU A",
            [SCOPE, QUALITY, RETURNS, delivery(days)],
        )
    yield "riverbend-v1.pdf", render(
        "Riverbend Supply", 1, "All verified products", [SCOPE, delivery(7)],
    )
    yield "cedar-v1.pdf", render(
        "Cedar Logistics", 1, "SKU C", [SCOPE, QUALITY, WARRANTY, PAYMENT, RETURNS, delivery("5-10")],
    )
    yield "riverbend-catalog-v1.pdf", render(
        "Riverbend Supply", 1, "SKUs B and F",
        [("Stocked components", [
            ("Pack sizes", [
                "SKU  | Component          | Units per carton | Unit",
                "B    | Terminal block     | 24               | pieces",
                "F    | Cable gland        | 12               | pieces",
            ]),
            ("Ordering unit", "Order in whole cartons. The carton size is independent of current stock."),
        ])], catalog=True,
    )


if __name__ == "__main__":
    OUTPUT.mkdir(exist_ok=True)
    for filename, payload in corpus():
        (OUTPUT / filename).write_bytes(payload)
