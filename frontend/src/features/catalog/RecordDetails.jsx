import { Artwork, Specs } from './Studio'
import { Destination } from '../../Delivery'
export default function RecordDetails({ record, stock, product }) {
  const fields = product
    ? {
        SKU: record.sku,
        Category: record.category,
        'Unit price': '₹' + record.unit_price,
        'Tax rate': record.tax_rate + '%',
        'On hand': stock?.quantity_on_hand,
        Reserved: stock?.quantity_reserved,
        Available: stock?.available,
      }
    : { Email: record.email }
  return (
    <>
      {!product && <Destination customer={record} />}
      {product && (
        <>
          <Artwork product={record} live />
          <Specs product={record} />
        </>
      )}
      <dl className="record-details">
        {Object.entries({
          ...fields,
          Status: record.is_active ? 'Active' : 'Inactive',
          'Created (UTC)': record.created_at,
          'Last update (UTC)': record.updated_at,
        }).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value ?? '—'}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}
