// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { Form, OrderForm } from './Forms'
afterEach(cleanup)
it('rejects blank names, negative prices, invalid phone numbers and zero changes', () => {
  const save = vi.fn()
  render(
    <Form
      fields={{
        name: 'text',
        unit_price: 'number',
        phone: 'tel?',
        quantity: 'number',
      }}
      save={save}
    />,
  )
  for (const [label, value] of [
    ['name', '  '],
    ['unit price', '-1'],
    ['phone', 'no'],
    ['quantity', '0'],
  ]) {
    const input = screen.getByLabelText(label)
    fireEvent.change(input, { target: { value } })
    expect(input.checkValidity()).toBe(false)
  }
  fireEvent.click(screen.getByText('Save'))
  expect(save).not.toHaveBeenCalled()
})
it('combines stock demand across repeated lines', () => {
  const data = {
    inventory: [{ product_id: 1, available: 1 }],
    customers: [],
    categories: [{ id: 1, is_active: true }],
    products: [{ id: 1, category_id: 1, is_active: true, name: 'Desk' }],
  }
  render(<OrderForm data={data} save={vi.fn()} />)
  fireEvent.click(screen.getByText('+ Add product'))
  for (const select of screen.getAllByLabelText('Product'))
    fireEvent.change(select, { target: { value: '1' } })
  expect(screen.getByRole('alert').textContent).toContain('2 requested')
  expect(screen.getByText('Submit order').disabled).toBe(true)
})
