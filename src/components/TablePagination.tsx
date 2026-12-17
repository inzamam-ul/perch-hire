import Link from 'next/link';

export const TABLE_PAGE_SIZE = 10;

export function parsePageParam(raw: string | undefined): number {
  const page = Number(raw);
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

export function TablePagination({ page, pageCount, total, label }: {
  page: number;
  pageCount: number;
  total: number;
  label: string;
}) {
  if (pageCount <= 1) return null;
  return (
    <div className="table-pagination">
      <span className="table-pagination-info">Page {page} of {pageCount} · {total} {label}</span>
      <div className="table-pagination-nav">
        {page > 1 ? (
          <Link href={`?page=${page - 1}`} className="secondary-button">‹ Newer</Link>
        ) : (
          <span className="secondary-button is-disabled" aria-disabled="true">‹ Newer</span>
        )}
        {page < pageCount ? (
          <Link href={`?page=${page + 1}`} className="secondary-button">Older ›</Link>
        ) : (
          <span className="secondary-button is-disabled" aria-disabled="true">Older ›</span>
        )}
      </div>
    </div>
  );
}
