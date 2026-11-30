export function messageFromError(error) {
  const data = error?.response?.data
  if (typeof data === 'string') return data
  if (data?.detail) return data.detail
  if (data && typeof data === 'object') {
    const fields = Object.entries(data)
      .map(([field, messages]) => {
        const text = Array.isArray(messages) ? messages.join(' ') : String(messages)
        return text ? `${field}: ${text}` : ''
      })
      .filter(Boolean)
    if (fields.length) return fields.join(' · ')
  }
  return error?.message || 'Something went wrong. Please try again.'
}

export function formatSalary(min, max) {
  if (!min && !max) return 'Salary not listed'
  const format = value => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number(value))
  if (min && max) return `₹${format(min)} – ₹${format(max)}`
  return min ? `From ₹${format(min)}` : `Up to ₹${format(max)}`
}

export function formatDate(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(value))
}
