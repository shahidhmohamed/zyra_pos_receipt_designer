from odoo import fields, models, _

class PosConfig(models.Model):
    _inherit = 'pos.config'

    use_custom_receipt = fields.Boolean(string="Use Custom Receipt")
    receipt_design_id = fields.Many2one('zyra.receipt.template', string="Receipt Design")

class ResConfigSettings(models.TransientModel):
    _inherit = 'res.config.settings'
    
    use_custom_receipt = fields.Boolean(string="Use Custom Receipt", related='pos_config_id.use_custom_receipt', readonly=False)
    receipt_design_id = fields.Many2one('zyra.receipt.template', string="Receipt Design", related='pos_config_id.receipt_design_id', readonly=False)
    groq_api_key = fields.Char(
        string="Groq API Key",
        config_parameter="zyra_pos_receipt_designer.groq_api_key",
    )
