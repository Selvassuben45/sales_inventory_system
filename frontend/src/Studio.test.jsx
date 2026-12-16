// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import Appearance from './Appearance'
import { ProductPicker } from './features/catalog/Studio'
import { Form } from './Forms'

afterEach(() => {
  cleanup()
  localStorage.clear()
})
it('restores a custom color and dark mode after reopening', () => {
  const first = render(<Appearance />)
  fireEvent.click(screen.getByLabelText('Dark mode'))
  fireEvent.change(screen.getByLabelText('Custom color'), {
    target: { value: '#a312c6' },
  })
  first.unmount()
  render(<Appearance />)
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(document.documentElement.style.getPropertyValue('--accent')).toBe(
    '#a312c6',
  )
})
it('saves the selected artwork and specifications', () => {
  const save = vi.fn()
  render(
    <Form
      fields={{ sku: 'text', specifications: 'text?' }}
      initial={{ sku: 'KB', specifications: 'RGB | Wired' }}
      save={save}
    />,
  )
  fireEvent.click(screen.getByText('RGB keyboard'))
  fireEvent.click(screen.getByText('Save'))
  expect(save).toHaveBeenCalledWith({
    sku: 'KB',
    image_key: 'keyboard',
    specifications: 'RGB | Wired',
  })
})
it('searches by specs and selects a product without altering the price', () => {
  const onChoose = vi.fn()
  const products = [
    {
      id: 4,
      name: 'Board',
      image_key: 'keyboard',
      specifications: 'Wireless | RGB',
      unit_price: '1999.00',
    },
    { id: 6, name: 'Mouse' },
  ]
  render(
    <ProductPicker
      products={products}
      onChoose={onChoose}
      available={new Map([['4', 2]])}
    />,
  )
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'rgb' } })
  expect(screen.queryByText('Mouse')).toBeNull()
  fireEvent.click(screen.getByText('Board'))
  expect(onChoose).toHaveBeenCalledWith('4')
})
