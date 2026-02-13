import logging

from odoo import http
from odoo.http import request

_LOGGER = logging.getLogger(__name__)

# class ZyraPosReceiptDesigner(http.Controller):
#     @http.route('/zyra_pos_receipt_designer/zyra_pos_receipt_designer', auth='public')
#     def index(self, **kw):
#         return "Hello, world"

#     @http.route('/zyra_pos_receipt_designer/zyra_pos_receipt_designer/objects', auth='public')
#     def list(self, **kw):
#         return http.request.render('zyra_pos_receipt_designer.listing', {
#             'root': '/zyra_pos_receipt_designer/zyra_pos_receipt_designer',
#             'objects': http.request.env['zyra_pos_receipt_designer.zyra_pos_receipt_designer'].search([]),
#         })

#     @http.route('/zyra_pos_receipt_designer/zyra_pos_receipt_designer/objects/<model("zyra_pos_receipt_designer.zyra_pos_receipt_designer"):obj>', auth='public')
#     def object(self, obj, **kw):
#         return http.request.render('zyra_pos_receipt_designer.object', {
#             'object': obj
#         })


class ZyraReceiptLogoController(http.Controller):
    @http.route(
        ["/web/image/zyra.receipt.logo/<string:logo_key>/image"],
        type="http",
        auth="public",
        website=False,
        sitemap=False,
    )
    def receipt_logo_image(self, logo_key, **kwargs):
        domain = [("active", "=", True)]
        if logo_key.isdigit():
            domain.append(("id", "=", int(logo_key)))
        else:
            domain.append(("logo_key", "=", logo_key))
        logo = request.env["zyra.receipt.logo"].sudo().search(domain, limit=1)
        if not logo:
            _LOGGER.info("Receipt logo not found for key %s", logo_key)
            return request.not_found()
        return request.redirect(
            "/web/image?model=zyra.receipt.logo&field=image&id=%s" % logo.id
        )
