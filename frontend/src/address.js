export function complete(c) {
  return (
    c &&
    c.address?.trim().length >= 8 &&
    c.city &&
    c.city.toLowerCase() !== c.address.trim().toLowerCase() &&
    c.state &&
    /^[1-9]\d{5}$/.test(c.pin_code) &&
    /^(?:\+91[ -]?)?[1-9]\d{9}$/.test(c.phone)
  )
}
