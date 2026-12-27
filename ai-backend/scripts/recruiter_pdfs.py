"""Build the eight fictional supplier agreements and the matching stock catalog."""

import json
from io import BytesIO
from pathlib import Path
from textwrap import wrap

from reportlab.pdfgen.canvas import Canvas

from tests.build_supplier_pdfs import PAYMENT, RETURNS, WARRANTY, delivery

OUTPUT = Path(__file__).resolve().parents[1] / "app" / "recruiter_assets"
# Supplier, product, SKU, stock, minimum, lead time, returns, warranty, invoice, version, accent, inspection.
TERMS = (
    ("Cobalt Optics", "Barcode scanner", "SCN-10", 4, 10, "12", 14, 24, 30, 2, "#3348B4",
     "Scan the enclosed test label at two distances and match the serial number to the dispatch note."),
    ("Millway Papers", "Thermal receipt rolls", "ROL-80", 8, 8, "7", 10, 6, 15, 1, "#147467",
     "Check roll width, core diameter and print contrast. Store cartons away from direct sunlight."),
    ("Oriole Systems", "Label printer", "PRT-42", 2, 6, "5-10", 21, 18, 45, 3, "#B7512D",
     "Run the printhead test and confirm that the power adapter and calibration sheet are enclosed."),
    ("Mossline Storage", "Stackable tote", "BIN-24", 0, 12, "4", 30, 12, 30, 2, "#237052",
     "Check handles and corner seams for stress marks. Test the lid fit before stacking loaded totes."),
    ("Beacon Weighing", "Bench scale", "SCL-30", 16, 5, "14", 7, 36, 60, 1, "#6445A0",
     "Check the calibration seal and compare the zero reading with the inspection certificate."),
    ("Coppertrail Cables", "USB-C cable pack", "CBL-20", 36, 15, "3", 14, 12, 21, 4, "#A45126",
     "Count ten cables per pack. Check connector alignment and test a sample for data continuity."),
    ("Quarry Cartons", "Double-wall carton", "BOX-60", 240, 100, "8", 15, 6, 30, 1, "#225995",
     "Measure the folded carton and inspect the edge crush rating stamped on the bottom panel."),
    ("Harborlift Tools", "Platform trolley", "TRY-90", 13, 4, "10-14", 28, 24, 45, 2, "#17677D",
     "Verify the rated load plate, test both wheel locks and inspect the handle fasteners."),
)


def build(number, terms):
    supplier, name, sku, stock, minimum, days, returns, warranty, invoice, version, accent, inspection = terms
    pages = [("Order particulars", [
        ("Contracting parties", f"Agreement IVX-26-{number:03d} takes effect on 1 January 2026. "
         f"{supplier} supplies {name.lower()} to Juniper Retail under accepted purchase orders."),
        ("Receiving inspection", inspection),
    ]), delivery(days)]
    for (section, clauses), original, value in zip(
            (RETURNS, WARRANTY, PAYMENT), (14, 12, 30), (returns, warranty, invoice), strict=True):
        pages.append((section, [(title, content.replace(str(original), str(value))) for title, content in clauses]))

    out = BytesIO()
    pdf = Canvas(out, pagesize=(432, 534), invariant=1, pageCompression=1)
    pdf.setTitle(f"{supplier} | {sku} | Sample agreement")
    pdf.setAuthor("Inventrix demo")

    def label(x, y, text, size, color="#142640", bold=False):
        font = "Helvetica-Bold" if bold else "Helvetica"
        assert x + pdf.stringWidth(text, font, size) <= 406, "Text exceeds page width"
        pdf.setFillColor(color)
        pdf.setFont(font, size)
        pdf.drawString(x, y, text)

    for page, (heading, clauses) in enumerate(pages, 1):
        pdf.setFillColor(accent)
        pdf.rect(0, 403, 432, 131, stroke=0, fill=1)
        for i in range(3):
            pdf.setStrokeColor("#FFFFFF")
            pdf.setLineWidth(2)
            pdf.roundRect(353 + 8 * i, 467 + 8 * i, 29, 29, 7, stroke=1)
        label(29, 502, f"SUPPLY AGREEMENT   /   V{version}", 10, "#FFFFFF", True)
        label(29, 459, supplier, 24, "#FFFFFF", True)
        label(29, 429, "SKU " + sku, 12, "#FFFFFF")
        label(29, 359, f"Section {page} - {heading}", 18, bold=True)
        y = 310
        for n, (title, text) in enumerate(clauses, 1):
            label(29, y, f"{page}.{n}  {title}", 13, accent, True)
            y -= 23
            for line in wrap(text, width=59):
                label(29, y, line, 11)
                y -= 17
            y -= 29
        assert y > 46
        for i in range(len(pages)):
            pdf.setFillColor(accent if i < page else "#D5DDEC")
            pdf.rect(29 + i * 76, 56, 71, 3, stroke=0, fill=1)
        label(29, 29, "INVENTRIX    /    SYNTHETIC FIXTURE", 9, accent, True)
        label(344, 29, f"Page {page} of {len(pages)}", 10)
        pdf.showPage()
    pdf.save()
    return out.getvalue(), dict(sku=sku, supplier=supplier, name=name, version=version,
                                currentStock=stock, minimumStock=minimum)


if __name__ == "__main__":
    OUTPUT.mkdir(exist_ok=True)
    catalog = []
    for number, terms in enumerate(TERMS, 1):
        data, record = build(number, terms)
        (OUTPUT / (record["sku"] + ".pdf")).write_bytes(data)
        catalog.append(record)
    (OUTPUT / "catalog.json").write_text(json.dumps(catalog, indent=2) + "\n", encoding="utf8", newline="\n")
