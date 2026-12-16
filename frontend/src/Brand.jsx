export default function Brand() {
  return (
    <b className="brand" aria-label="Stockroom">
      <i aria-hidden="true" />
      <span className="wordmark" aria-hidden="true">
        {Array.from('Stockroom', (letter, index) => (
          <span key={index} style={{ '--letter': index }}>
            {letter}
          </span>
        ))}
      </span>
    </b>
  )
}
