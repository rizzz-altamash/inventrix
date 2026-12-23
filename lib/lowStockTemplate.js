// lib/lowStockTemplate.js

export default function lowStockTemplate(product) {
  const { currentStock, minimumStock } = product;

  const escapeHtml = (value) =>
    String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');

  const name = escapeHtml(product.name);
  const sku = escapeHtml(product.sku);

  const shortage = Math.max(0, minimumStock - currentStock);
  const isOutOfStock = currentStock === 0;

  const status = isOutOfStock ? 'Out of Stock' : 'Low Stock';

  const heading = isOutOfStock
    ? 'Product Out of Stock'
    : 'Inventory Running Low';

  const description = isOutOfStock
    ? 'This product is currently out of stock and requires replenishment.'
    : currentStock === minimumStock
      ? 'This product has reached its minimum stock level.'
      : 'This product has fallen below its minimum stock level.';

  const statusColor = isOutOfStock ? '#DC2626' : '#B45309';
  const badgeBackground = isOutOfStock ? '#FEE2E2' : '#FFF3DF';
  const dotColor = isOutOfStock ? '#DC2626' : '#D97706';

  const inventoryUrl = escapeHtml(
    process.env.INVENTORY_URL || process.env.NEXTAUTH_URL
  );

  const year = new Date().getFullYear();

  return `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${status} | Inventrix</title>

    <style>
      @media only screen and (max-width: 480px) {
        .outer {
          padding: 16px 10px !important;
        }

        .content {
          padding: 24px 20px !important;
        }

        .header {
          padding: 22px 20px !important;
        }

        .heading {
          font-size: 25px !important;
          line-height: 32px !important;
        }

        .brand {
          font-size: 20px !important;
        }

        .header-label {
          font-size: 9px !important;
          letter-spacing: 1px !important;
        }

        .stock-number {
          font-size: 32px !important;
        }

        .stock-cell {
          padding: 16px 14px !important;
        }
      }
    </style>
  </head>

  <body style="
    margin: 0;
    padding: 0;
    background-color: #F5F5F7;
    font-family: Arial, Helvetica, sans-serif;
    color: #18181B;
  ">

    <!-- Email inbox preview -->
    <div style="
      display: none;
      max-height: 0;
      overflow: hidden;
      opacity: 0;
      mso-hide: all;
    ">
      ${name} — Only ${currentStock} units remaining.
      Minimum stock level is ${minimumStock}.
    </div>

    <table
      role="presentation"
      width="100%"
      cellpadding="0"
      cellspacing="0"
      border="0"
      bgcolor="#F5F5F7"
    >
      <tr>
        <td
          align="center"
          class="outer"
          style="padding: 40px 16px;"
        >

          <!-- Main Container -->
          <table
            role="presentation"
            width="100%"
            cellpadding="0"
            cellspacing="0"
            border="0"
            bgcolor="#FFFFFF"
            style="
              max-width: 520px;
              background-color: #FFFFFF;
              border: 1px solid #E4E4E7;
              border-radius: 20px;
              border-spacing: 0;
            "
          >

            <!-- Header -->
            <tr>
              <td
                class="header"
                bgcolor="#111113"
                style="
                  background-color: #111113;
                  padding: 26px 30px;
                  border-radius: 19px 19px 0 0;
                "
              >

                <table
                  role="presentation"
                  width="100%"
                  cellpadding="0"
                  cellspacing="0"
                  border="0"
                >
                  <tr>
                    <td
                      class="brand"
                      style="
                        font-size: 24px;
                        font-weight: 700;
                        color: #FFFFFF;
                        letter-spacing: -0.8px;
                      "
                    >
                      &#9670;&nbsp; Inventrix
                    </td>

                    <td
                      align="right"
                      class="header-label"
                      style="
                        color: #D4D4D8;
                        font-size: 10px;
                        font-weight: 600;
                        letter-spacing: 2px;
                      "
                    >
                      INVENTORY ALERT
                    </td>
                  </tr>
                </table>

              </td>
            </tr>

            <!-- Main Content -->
            <tr>
              <td
                class="content"
                style="padding: 32px 30px 26px;"
              >

                <!-- Status Badge -->
                <span style="
                  display: inline-block;
                  background-color: ${badgeBackground};
                  color: ${statusColor};
                  padding: 7px 14px;
                  border-radius: 30px;
                  font-size: 12px;
                  font-weight: 600;
                ">
                  <span style="color: ${dotColor};">
                    &#9679;
                  </span>
                  &nbsp;${status}
                </span>

                <!-- Heading -->
                <h1
                  class="heading"
                  style="
                    margin: 18px 0 10px;
                    font-size: 30px;
                    line-height: 38px;
                    font-weight: 700;
                    color: #18181B;
                    letter-spacing: -1px;
                  "
                >
                  ${heading}
                </h1>

                <p style="
                  margin: 0 0 24px;
                  color: #62626C;
                  font-size: 15px;
                  line-height: 24px;
                ">
                  ${description}
                </p>

                <!-- Product Card -->
                <table
                  role="presentation"
                  width="100%"
                  cellpadding="0"
                  cellspacing="0"
                  border="0"
                  bgcolor="#FAFAFA"
                  style="
                    background-color: #FAFAFA;
                    border: 1px solid #E4E4E7;
                    border-radius: 14px;
                    border-spacing: 0;
                    table-layout: fixed;
                  "
                >

                  <!-- Product Information -->
                  <tr>
                    <td
                      colspan="2"
                      style="
                        padding: 20px;
                        border-bottom: 1px solid #E4E4E7;
                        word-break: break-word;
                      "
                    >
                      <div style="
                        font-size: 19px;
                        font-weight: 700;
                        color: #18181B;
                        letter-spacing: -0.4px;
                        line-height: 26px;
                      ">
                        ${name}
                      </div>

                      <div style="
                        margin-top: 5px;
                        font-size: 13px;
                        color: #71717A;
                        font-weight: 500;
                      ">
                        SKU &nbsp;&middot;&nbsp; ${sku}
                      </div>
                    </td>
                  </tr>

                  <!-- Stock Statistics -->
                  <tr>
                    <td
                      width="50%"
                      class="stock-cell"
                      style="
                        padding: 20px;
                        border-right: 1px solid #E4E4E7;
                      "
                    >
                      <div style="
                        font-size: 13px;
                        color: #62626C;
                        font-weight: 500;
                      ">
                        Available stock
                      </div>

                      <div
                        class="stock-number"
                        style="
                          margin-top: 8px;
                          font-size: 38px;
                          font-weight: 700;
                          color: ${statusColor};
                          letter-spacing: -1px;
                        "
                      >
                        ${currentStock}
                      </div>
                    </td>

                    <td
                      width="50%"
                      class="stock-cell"
                      style="padding: 20px;"
                    >
                      <div style="
                        font-size: 13px;
                        color: #62626C;
                        font-weight: 500;
                      ">
                        Minimum stock
                      </div>

                      <div
                        class="stock-number"
                        style="
                          margin-top: 8px;
                          font-size: 38px;
                          font-weight: 700;
                          color: #18181B;
                          letter-spacing: -1px;
                        "
                      >
                        ${minimumStock}
                      </div>
                    </td>
                  </tr>
                </table>

                <!-- Restock Recommendation -->
                <p style="
                  margin: 20px 0 24px;
                  color: #27272A;
                  font-size: 14px;
                  line-height: 23px;
                ">
                  ${
                    shortage > 0
                      ? `Restock at least <strong>${shortage}
                         ${shortage === 1 ? 'unit' : 'units'}</strong>
                         to reach the minimum.`
                      : 'Consider restocking before the next sale.'
                  }
                </p>

                <!-- CTA Button -->
                <table
                  role="presentation"
                  width="100%"
                  cellpadding="0"
                  cellspacing="0"
                  border="0"
                >
                  <tr>
                    <td
                      align="center"
                      bgcolor="#09090B"
                      style="
                        background-color: #09090B;
                        border-radius: 10px;
                      "
                    >
                      <a
                        href="${inventoryUrl}"
                        target="_blank"
                        style="
                          display: block;
                          padding: 17px 20px;
                          color: #FFFFFF;
                          font-size: 15px;
                          font-weight: 600;
                          text-decoration: none;
                          border-radius: 10px;
                        "
                      >
                        View inventory &nbsp; &#8594;
                      </a>
                    </td>
                  </tr>
                </table>

                <!-- Footer -->
                <table
                  role="presentation"
                  width="100%"
                  cellpadding="0"
                  cellspacing="0"
                  border="0"
                  style="margin-top: 28px;"
                >
                  <tr>
                    <td
                      align="center"
                      style="
                        padding-top: 22px;
                        border-top: 1px solid #E4E4E7;
                      "
                    >
                      <p style="
                        margin: 0;
                        color: #71717A;
                        font-size: 12px;
                        line-height: 19px;
                      ">
                        You're receiving this email because low-stock
                        alerts are enabled for your Inventrix account.
                      </p>

                      <p style="
                        margin: 16px 0 0;
                        color: #71717A;
                        font-size: 11px;
                        line-height: 18px;
                      ">
                        &copy; ${year} Inventrix. All rights reserved.
                      </p>
                    </td>
                  </tr>
                </table>

              </td>
            </tr>
          </table>

        </td>
      </tr>
    </table>
  </body>
  </html>
  `;
}
