from odoo import api, fields, models


class ZyraReceiptTemplate(models.Model):
    _name = "zyra.receipt.template"
    _description = "Zyra Receipt Template"
    _order = "name"

    name = fields.Char(required=True)
    code = fields.Text(string="Receipt Code")

    @api.model
    def get_groq_api_key(self):
        return self.env["ir.config_parameter"].sudo().get_param(
            "zyra_pos_receipt_designer.groq_api_key"
        )
