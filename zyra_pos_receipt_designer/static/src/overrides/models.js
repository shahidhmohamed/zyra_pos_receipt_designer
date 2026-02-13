/** @odoo-module */
import { patch } from "@web/core/utils/patch";
import { OrderReceipt } from "@point_of_sale/app/screens/receipt_screen/receipt/order_receipt";
import { PrinterService } from "@point_of_sale/app/services/printer_service";
import { onMounted, onPatched } from "@odoo/owl";
import { renderToString } from "@web/core/utils/render";
import { useService } from "@web/core/utils/hooks";

async function buildCustomReceiptHtml(order, env) {
  if (!order) return null;
  const orm = env.services.orm;
  const pos = env.services.pos;

  const configIdFromOrder =
    order.config?.id ||
    order.config_id?.id ||
    order.config_id ||
    pos?.config?.id;
  let config = order.config || pos?.config;
  if (!config || config.use_custom_receipt === undefined) {
    if (!configIdFromOrder) return null;
    const records = await orm.read(
      "pos.config",
      [configIdFromOrder],
      ["use_custom_receipt", "receipt_design_id"],
    );
    config = records.length ? records[0] : config;
  }
  if (!config || !config.use_custom_receipt) return null;

  const designField =
    config.receipt_design_id || pos?.config?.receipt_design_id;
  const receipt_design_id = Array.isArray(designField)
    ? designField[0]
    : designField?.id || designField;
  if (!receipt_design_id) return null;

  const records = await orm.read(
    "zyra.receipt.template",
    [receipt_design_id],
    ["code"],
  );
  const receipt_design = records.length ? records[0].code : null;
  if (!receipt_design) return null;

  const orderLinesData = [];
  let totalQuantity = 0;

  order.getOrderlines().forEach((line) => {
    totalQuantity += line.getQuantity();
    orderLinesData.push({
      productName: line.getFullProductName(),
      unitPriceBeforeDiscount: line.displayPriceUnitNoDiscount,
      quantity: line.getQuantity(),
      amount: line.displayPrice,
      discount: line.discount,
      customer_note: line.customerNote,
      get_product() {
        return { display_name: line.getFullProductName() };
      },
      get_display_price() {
        return line.displayPrice;
      },
      get_discount() {
        return line.discount || 0;
      },
      get_quantity_str_with_unit() {
        const qty = line.getQuantityStr
          ? line.getQuantityStr().qtyStr
          : String(line.getQuantity());
        const unit = line.getUnit ? line.getUnit() : null;
        const unitName = unit && unit.name ? unit.name : "";
        return unitName ? `${qty} ${unitName}` : qty;
      },
    });
  });

  const rawDate = order.date_order?.toJSDate
    ? order.date_order.toJSDate()
    : order.date_order;
  const dateObject = rawDate instanceof Date ? rawDate : new Date(rawDate);
  const orderDateFormatted = dateObject.toLocaleDateString();
  const orderTimeFormatted = dateObject.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  const data = {
    widget: env,
    pos: order.pos,
    order: order,
    receipt: order,
    orderlines: orderLinesData,
    paymentlines: order.payment_ids,
    totalItems: orderLinesData.length,
    totalQuantity: totalQuantity,
    cardNumber: order.card_number,
    receipt_date: orderDateFormatted,
    receipt_time: orderTimeFormatted,
  };

  const parser = new DOMParser();
  const strtemplate =
    '<templates><t t-name="receipt_design">' +
    receipt_design +
    "</t></templates>";
  const xmlDoc = parser.parseFromString(strtemplate, "text/xml");
  const template = xmlDoc.querySelectorAll("templates > [t-name]")[0];
  if (!template) return null;

  const app = renderToString.app;
  app.addTemplate("receipt_design", template);

  return await renderToString("receipt_design", data);
}

patch(PrinterService.prototype, {
  setup(env, { renderer }) {
    super.setup(...arguments);
    this.env = env;
  },
  async print(component, props, options = {}) {
    if (component === OrderReceipt) {
      try {
        const html = await buildCustomReceiptHtml(props?.order, this.env);
        if (html) {
          const wrapper = document.createElement("div");
          wrapper.innerHTML = html;
          const el = wrapper.firstElementChild || wrapper;
          return await this.printHtml(el, options);
        }
      } catch (e) {
        // fall back to default print
      }
    }
    return await super.print(...arguments);
  },
});

patch(OrderReceipt.prototype, {
  setup() {
    super.setup();
    this.orm = useService("orm");
    this.notification = useService("notification");
    this.pos = useService("pos");

    const applyCustomReceipt = async () => {
      const order = this.props.order;
      if (!order) {
        this.notification.add("Custom receipt: no order found", {
          type: "warning",
        });
        return;
      }
      const receipt = await buildCustomReceiptHtml(order, this.env);
      if (!receipt) {
        this.notification.add("Custom receipt: template not ready", {
          type: "warning",
        });
        return;
      }
      const resolveTarget = () => {
        if (this.el && this.el.classList?.contains("pos-receipt")) {
          return this.el;
        }
        return (
          this.el?.querySelector(".pos-receipt") ||
          document.querySelector(".pos-receipt")
        );
      };

      const target = resolveTarget();
      if (target) {
        if (target.getAttribute("data-zyra-receipt") === "1") {
          return;
        }
        target.innerHTML = receipt;
        target.setAttribute("data-zyra-receipt", "1");
        this.notification.add("Custom receipt applied", { type: "success" });
      } else {
        // Try once more after render tick
        setTimeout(() => {
          const retry = resolveTarget();
          if (retry) {
            if (retry.getAttribute("data-zyra-receipt") === "1") {
              return;
            }
            retry.innerHTML = receipt;
            retry.setAttribute("data-zyra-receipt", "1");
            this.notification.add("Custom receipt applied", {
              type: "success",
            });
          } else {
            this.notification.add("Custom receipt: target not found", {
              type: "danger",
            });
          }
        }, 0);
      }
    };

    onMounted(async () => {
      await applyCustomReceipt();
    });

    onPatched(async () => {
      await applyCustomReceipt();
    });
  },
});
