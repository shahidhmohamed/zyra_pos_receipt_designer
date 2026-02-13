{
    'name': "Zyra POS Receipt Designer",

    'summary': "Short (1 phrase/line) summary of the module's purpose",

    'description': """
Long description of module's purpose
    """,

    'author': "My Company",
    'website': "https://www.yourcompany.com",

    # Categories can be used to filter modules in modules listing
    # Check https://github.com/odoo/odoo/blob/15.0/odoo/addons/base/data/ir_module_category_data.xml
    # for the full list
    'version': '0.1',
    'application': True,

    # any module necessary for this one to work correctly
    'depends': ['base', 'web', 'point_of_sale'],

    # always loaded
    'data': [
        'security/ir.model.access.csv',
        'views/views.xml',
        'views/receipt_logos.xml',
        'views/receipt_templates.xml',
        'views/templates.xml',
        'views/res_config_settings.xml',
        # 'views/pos_config_view.xml'
    ],

    'assets': {
        'web.assets_backend': [
            'zyra_pos_receipt_designer/static/src/app/screens/designer/designer.js',
            'zyra_pos_receipt_designer/static/src/app/screens/designer/designer.xml',
            'zyra_pos_receipt_designer/static/src/app/screens/designer/designer.scss',
        ],
        'point_of_sale._assets_pos': [
            'zyra_pos_receipt_designer/static/src/overrides/models.js',
        ],
    },

    # only loaded in demonstration mode
    'demo': [
        'demo/demo.xml',
    ],
}
