import Icon from './Icon'

export default function StatCard({ label, value, icon }) {
  return (
    <div className="stat-card">
      <span className="stat-icon"><Icon name={icon} /></span>
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  )
}
