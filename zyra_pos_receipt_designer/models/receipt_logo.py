import uuid

from odoo import api, fields, models


class ZyraReceiptLogo(models.Model):
    _name = "zyra.receipt.logo"
    _description = "Zyra Receipt Logo"
    _order = "name"

    name = fields.Char(required=True)
    image = fields.Binary(string="Logo", attachment=True, required=True)
    active = fields.Boolean(default=True)
    company_id = fields.Many2one(
        "res.company",
        string="Company",
        default=lambda self: self.env.company,
        required=True,
    )
    logo_key = fields.Char(
        string="Logo Key",
        required=True,
        copy=False,
        readonly=True,
        default=lambda self: self._generate_logo_key(),
    )

    _sql_constraints = [
        ("logo_key_unique", "unique(logo_key)", "Logo key must be unique."),
    ]

    def _generate_logo_key(self):
        return uuid.uuid4().hex

    def _ensure_logo_key(self, vals):
        if not vals.get("logo_key"):
            vals["logo_key"] = self._generate_logo_key()
        if not vals.get("name"):
            vals["name"] = vals["logo_key"]
        return vals

    @api.model
    def create(self, vals):
        if isinstance(vals, list):
            vals = [self._ensure_logo_key(item) for item in vals]
        else:
            vals = self._ensure_logo_key(vals)
        return super().create(vals)
