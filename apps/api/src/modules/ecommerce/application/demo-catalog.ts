/** Demo Shopify catalog used for connect/sync without a live store. Amounts in paise. */
export function demoShopifyCatalog() {
  return {
    products: [
      {
        externalId: 'sh_prod_bridal_ng',
        title: 'Rose-gold bridal necklace',
        handle: 'rose-gold-bridal-necklace',
        status: 'active',
        vendor: 'Parakkat Jewels',
        productType: 'Necklace',
        tags: ['bridal', 'online'],
        images: [{ src: 'https://cdn.example.com/bridal-ng.jpg' }],
        variants: [
          {
            externalId: 'sh_var_bridal_ng',
            sku: 'BRIDAL-NG-01',
            title: 'Default',
            price: 18500000,
            compareAtPrice: 19900000,
            inventoryQty: 8,
          },
        ],
      },
      {
        externalId: 'sh_prod_diamond_stud',
        title: 'Diamond stud earrings',
        handle: 'diamond-stud-earrings',
        status: 'active',
        vendor: 'Parakkat Jewels',
        productType: 'Earrings',
        tags: ['everyday', 'online'],
        variants: [
          {
            externalId: 'sh_var_diamond_stud',
            sku: 'DSTUD-01',
            title: '0.5ct pair',
            price: 4200000,
            inventoryQty: 24,
          },
        ],
      },
    ],
    collections: [
      {
        externalId: 'sh_col_bridal',
        title: 'Bridal Edit',
        handle: 'bridal-edit',
        productExternalIds: ['sh_prod_bridal_ng'],
      },
      {
        externalId: 'sh_col_everyday',
        title: 'Everyday Sparkle',
        handle: 'everyday-sparkle',
        productExternalIds: ['sh_prod_diamond_stud'],
      },
    ],
    coupons: [
      {
        externalId: 'sh_coupon_welcome10',
        code: 'WELCOME10',
        title: 'Welcome 10% off',
        discountType: 'percentage',
        value: 10,
        status: 'active',
      },
    ],
    abandonedCarts: [
      {
        externalId: 'sh_cart_1001',
        email: 'priya.online@example.com',
        mobile: '+919811122233',
        cartTotal: 4200000,
        itemCount: 1,
        abandonedAt: new Date(Date.now() - 36 * 3600 * 1000).toISOString(),
      },
    ],
    orders: [
      {
        externalId: 'sh_order_9001',
        orderNumber: '#1001',
        email: 'ananya.nair@example.com',
        mobile: '+919876543210',
        financialStatus: 'paid',
        fulfillmentStatus: 'fulfilled',
        currency: 'INR',
        subtotal: 18500000,
        discountTotal: 0,
        taxTotal: 0,
        shippingTotal: 0,
        grandTotal: 18500000,
        placedAt: new Date().toISOString(),
        lines: [
          {
            sku: 'BRIDAL-NG-01',
            title: 'Rose-gold bridal necklace',
            qty: 1,
            unitPrice: 18500000,
            productExternalId: 'sh_prod_bridal_ng',
          },
        ],
      },
    ],
  };
}
