export function AgendaSummary({ activeCount }: { activeCount: number }) {
  return (
    <div className="summary-strip">
      <div className="summary-item">
        <span className="summary-dot available-dot" />
        <span>
          <strong>Disponible</strong>
          <small>Horario libre</small>
        </span>
      </div>
      <div className="summary-item">
        <span className="summary-dot booked-dot" />
        <span>
          <strong>Reservada</strong>
          <small>Con cliente</small>
        </span>
      </div>
      <div className="summary-count">
        <strong>{activeCount}</strong>
        <span>reservas esta semana</span>
      </div>
    </div>
  )
}
