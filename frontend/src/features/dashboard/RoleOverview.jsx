import { Link } from 'react-router-dom'

export default function RoleOverview({ user, data }) {
  const { summary, users, outbox, pending, history } = data
  return (
    <div className="role-overview">
      {user.roles.includes('SALES') && (
        <section>
          <small>SALES</small>
          <h2>My orders</h2>
          <p>
            {
              data.orders.filter(
                (o) =>
                  o.created_by === user.id && o.status === 'PENDING_APPROVAL',
              ).length
            }{' '}
            awaiting a decision
          </p>
          <Link to="/orders">View orders →</Link>
        </section>
      )}
      {pending && (
        <section>
          <small>APPROVALS</small>
          <h2>Review queue</h2>
          <p>
            {pending.length} pending ·{' '}
            {history.filter((a) => a.decision === 'APPROVED').length} approved ·{' '}
            {history.filter((a) => a.decision === 'REJECTED').length} rejected
          </p>
          <Link to="/approvals">Review requests →</Link>
        </section>
      )}
      {users && (
        <section>
          <small>ADMINISTRATION</small>
          <h2>Operations</h2>
          <p>
            {summary.on_hand} on hand · {summary.reserved} reserved
          </p>
          <Link to="/users">
            {users.filter((u) => u.is_active).length} active accounts
          </Link>
          {' · '}
          <Link to="/outbox">{outbox.length} delivery issues</Link>
        </section>
      )}
    </div>
  )
}
