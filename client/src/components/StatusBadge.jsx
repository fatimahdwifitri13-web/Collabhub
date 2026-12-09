import React from 'react';

export default function StatusBadge({ status, contentStatus }) {
  // New unified 7-workflow statuses first
  if (status === 'REVISION_REQUESTED' || (status === 'ACTIVE' && contentStatus === 'REVISION_REQUESTED')) {
    return <span className="ch-badge ch-badge-revision">Perlu Revisi</span>;
  }
  if (status === 'CONTENT_SUBMITTED' || (status === 'ACTIVE' && contentStatus === 'SUBMITTED')) {
    return <span className="ch-badge ch-badge-pending">Menunggu Review Konten</span>;
  }
  if (status === 'AWAITING_TARGET_PROOF') {
    return <span className="ch-badge ch-badge-active">Kejar Target KPI</span>;
  }
  if (status === 'TARGET_PROOF_SUBMITTED') {
    return <span className="ch-badge ch-badge-pending">Konfirmasi Bukti Target</span>;
  }
  if (status === 'COMPLETED') {
    return <span className="ch-badge ch-badge-done">Selesai · Disetujui</span>;
  }

  switch (status) {
    case 'PENDING':
      return <span className="ch-badge ch-badge-pending">Pending</span>;
    case 'ACTIVE':
      return <span className="ch-badge ch-badge-active">Berjalan</span>;
    case 'REJECTED':
      return <span className="ch-badge ch-badge-revision">Ditolak</span>;
    case 'APPROVED':
    case 'ACCEPTED':
    case 'PROCESSED':
    case 'OPEN':
      return (
        <span className="ch-badge ch-badge-done">
          {status === 'OPEN'
            ? 'Terbuka'
            : status === 'PROCESSED'
            ? 'Dicairkan'
            : status === 'ACCEPTED'
            ? 'Diterima'
            : 'Disetujui'}
        </span>
      );
    case 'CLOSED':
      return <span className="ch-badge ch-badge-neutral">Ditutup</span>;
    default:
      return <span className="ch-badge ch-badge-neutral">{status}</span>;
  }
}
