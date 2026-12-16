import { test, expect } from '@playwright/test'
test('admin receives stock, sales submits, admin approves', async ({
  browser,
}) => {
  test.setTimeout(180000)
  const base = 'http://127.0.0.1:8011'
  const id = Date.now()
  const admin = await browser.newPage(),
    sales = await browser.newPage()
  async function login(p, email) {
    await p.goto(base)
    await p.getByLabel('Email').fill(email)
    await p.getByLabel('Password').fill('IntegrationTestsOnly!')
    await p.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(
      p.locator('.metrics').getByText('Confirmed sales'),
    ).toBeVisible({ timeout: 30000 })
  }
  await login(admin, 'admin@example.org')
  await expect(admin.getByText('Operations', { exact: true })).toBeVisible()
  const post = async (path, data) => {
    const result = await admin.request.post(base + '/api/v1/' + path, { data })
    expect(result.ok()).toBeTruthy()
    return result.json()
  }
  const cat = await post('categories', { name: 'Category ' + id })
  const product = await post('products', {
    category_id: cat.id,
    sku: String(id),
    name: 'Test ' + id,
    unit_price: '60000',
    tax_rate: '5',
  })
  await post('inventory/adjustments', {
    product_id: product.id,
    quantity: 4,
    reason: 'Receipt',
  })
  const customer = await post('customers', {
    name: 'Customer ' + id,
    phone: '9000000000',
    address: '1 Demo Street',
    city: 'Chennai',
    state: 'Tamil Nadu',
    pin_code: '600001',
  })
  await post('users', {
    full_name: 'Sales',
    email: id + '@example.org',
    password: 'IntegrationTestsOnly!',
  })
  await login(sales, id + '@example.org')
  await expect(sales.getByText('My orders')).toBeVisible()
  await expect(sales.getByText('Operations')).toHaveCount(0)
  for (const [page, name, detail] of [
    ['products', product.name, product.sku],
    ['customers', customer.name, 'Active'],
  ]) {
    await sales.getByLabel('Open navigation').click()
    await sales.getByRole('link', { name: page, exact: true }).click()
    await sales
      .getByRole('row')
      .filter({ hasText: name })
      .getByText('Details')
      .click()
    const dialog = sales.getByRole('dialog')
    await expect(dialog.getByText(detail, { exact: true })).toBeVisible()
    const close = dialog.getByRole('button', { name: 'Close', exact: true })
    await expect(close).toHaveText('✕')
    await close.click()
    await expect(dialog).toHaveCount(0)
  }
  await sales.getByLabel('Open navigation').click()
  await sales.getByRole('link', { name: 'overview', exact: true }).click()
  await sales.getByText('New order').click()
  await sales.getByLabel('Customer').selectOption(String(customer.id))
  await sales.getByLabel('Product').selectOption(String(product.id))
  await sales.getByLabel('Units').fill('5')
  await expect(sales.getByText('Submit order')).toBeDisabled()
  await sales.getByLabel('Units').fill('1')
  await expect(sales.getByText('Total ₹63000.00')).toBeVisible()
  await sales.getByText('Submit order').click()
  await expect(sales.getByRole('dialog')).toHaveCount(0)
  await expect(
    sales.getByRole('cell', { name: customer.name, exact: true }),
  ).toBeVisible()
  await admin.getByText('Refresh', { exact: true }).click()
  await admin
    .locator('.queue > div')
    .filter({ hasText: customer.name })
    .getByText('Review')
    .click()
  await admin.getByText('Approve', { exact: true }).click()
  await expect(admin.getByRole('dialog')).toHaveCount(0)
  await admin.getByLabel('Open navigation').click()
  await admin.getByRole('link', { name: 'orders', exact: true }).click()
  const order = admin.getByRole('row').filter({ hasText: customer.name })
  await order.getByText('Track order').click()
  const dialog = admin.getByRole('dialog')
  const preview = dialog.getByRole('button', { name: 'Preview lorry route' })
  await expect(dialog.getByText('Dispatch order')).toBeVisible()
  if (await preview.isVisible()) {
    await preview.click()
    await dialog.getByLabel('Road distance (km)').fill('300')
    await dialog.getByText('Play preview').click()
    await dialog.getByLabel('Lorry preview position').press('End')
    await expect(dialog.getByText('300.0 / 300.0 km')).toBeVisible()
    await dialog.getByText('Hide route').click()
  }
  await dialog.getByText('Dispatch order').click()
  await dialog.getByLabel('Courier').fill('Test Carrier')
  await dialog.getByLabel('Tracking number').fill('SHIP-123')
  await dialog.getByLabel('Expected delivery (IST)').fill('2099-01-01T12:30')
  await dialog.getByText('Confirm dispatch').click()
  await expect(order.getByText('DISPATCHED')).toBeVisible()
  await order.getByText('Track order').click()
  admin.once('dialog', (d) => d.accept())
  await dialog.getByText('Mark delivered').click()
  await expect(order.getByText('DELIVERED', { exact: true })).toBeVisible()
  await admin.getByLabel('Open navigation').click()
  await admin.getByRole('link', { name: 'overview', exact: true }).click()
  const stock = await (
    await admin.request.get(base + '/api/v1/inventory/' + product.id)
  ).json()
  expect(stock.quantity_on_hand).toBe(3)
  expect(stock.quantity_reserved).toBe(0)
  const response = await sales.request.post(base + '/api/v1/orders', {
    headers: { 'Idempotency-Key': String(id) },
    data: {
      customer_id: customer.id,
      items: [{ product_id: product.id, quantity: 2 }],
    },
  })
  expect(response.status()).toBe(201)
  await admin.getByLabel('Open navigation').click()
  await admin.getByRole('link', { name: 'approvals' }).click()
  await admin.getByText('Refresh', { exact: true }).click()
  await admin
    .getByRole('row')
    .filter({ hasText: customer.name })
    .getByText('Review')
    .click()
  await admin.getByText('Reject', { exact: true }).click()
  await admin.getByLabel(/^reason$/i).fill('Budget exceeded')
  await admin.getByText('Save', { exact: true }).click()
  await expect(admin.getByRole('dialog')).toHaveCount(0)
  const after = await (
    await admin.request.get(base + '/api/v1/inventory/' + product.id)
  ).json()
  expect(after.quantity_on_hand).toBe(3)
  expect(after.quantity_reserved).toBe(0)
  const buyer = await browser.newPage()
  buyer.setDefaultTimeout(30000)
  await buyer.goto(base + '/shop')
  await buyer.getByText('Create customer account').click()
  await buyer.getByLabel('Full name').fill('Test Buyer')
  await buyer.getByLabel('Email').fill('buyer' + id + '@example.org')
  await buyer.getByLabel('Password').fill('IntegrationTestsOnly!')
  await buyer
    .getByRole('button', { name: 'Create account', exact: true })
    .click()
  await buyer.getByLabel('Search products').fill(product.sku)
  await buyer.getByText('Add to basket').click()
  await buyer.getByText('Basket · 1').click()
  await buyer.getByLabel('phone').fill('9000000000')
  await buyer.getByLabel('Building, street and locality').fill('1 Example Road')
  await buyer.getByLabel('city').fill('Chennai')
  await buyer.getByLabel('state', { exact: true }).fill('Tamil Nadu')
  await buyer.getByLabel('PIN code').fill('600001')
  await buyer.getByRole('button', { name: 'Place order' }).click()
  await buyer.getByText('Track order').click()
  await expect(buyer.getByText('Order timeline')).toBeVisible()
  await expect(buyer.getByText('Test Buyer · 9000000000')).toBeVisible()
  await expect(buyer.getByText('Approve', { exact: true })).toHaveCount(0)
})
