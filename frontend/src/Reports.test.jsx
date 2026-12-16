// @vitest-environment jsdom
import { it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import RoleOverview from './features/dashboard/RoleOverview'
import RecordDetails from './features/catalog/RecordDetails'

it('shows only the current seller’s pending count', () => {
  const orders = [1, 2].map((created_by) => ({
    created_by,
    status: 'PENDING_APPROVAL',
  }))
  render(
    <MemoryRouter>
      <RoleOverview user={{ id: 1, roles: ['SALES'] }} data={{ orders }} />
    </MemoryRouter>,
  )
  expect(screen.getByText('1 awaiting a decision')).toBeTruthy()
  expect(screen.queryByText('Operations')).toBeNull()
})
it('shows product stock including zero available units', () => {
  render(
    <RecordDetails
      product
      record={{ unit_price: '1.00', tax_rate: '5', is_active: true }}
      stock={{ quantity_on_hand: 2, quantity_reserved: 2, available: 0 }}
    />,
  )
  expect(screen.getByText('0')).toBeTruthy()
  expect(screen.getByText('₹1.00')).toBeTruthy()
})
