const TIMESTAMP_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export function formatTimestamp(isoString) {
  if (!isoString) {
    return '—';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return TIMESTAMP_FORMATTER.format(date);
}

export function formatDate(dateStr) {
  if (!dateStr) {
    return '—';
  }
  return dateStr;
}

export function formatNumber(value) {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) {
    return '0';
  }
  return new Intl.NumberFormat('en-US').format(num);
}

export function formatCurrency(value) {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) {
    return '$0.00';
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(num);
}

export function statusToVariant(status) {
  switch (status) {
    case 'ACTIVE':
    case 'PRESENT':
    case 'APPROVED':
    case 'PAID':
    case 'RECEIVED':
    case 'COMPLETED':
    case 'DONE':
    case 'INCOME':
    case 'UP':
      return 'success';
    case 'PENDING':
    case 'DRAFT':
    case 'PARTIAL':
    case 'HALF_DAY':
    case 'ON_HOLD':
    case 'ORDERED':
    case 'IN_PROGRESS':
    case 'IN_REVIEW':
    case 'PROCESSED':
    case 'SENT':
      return 'warning';
    case 'RESIGNED':
    case 'TERMINATED':
    case 'ABSENT':
    case 'REJECTED':
    case 'CANCELLED':
    case 'OVERDUE':
    case 'EXPENSE':
    case 'DOWN':
      return 'danger';
    default:
      return 'info';
  }
}
