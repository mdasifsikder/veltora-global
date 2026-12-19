'use strict';

async function fetchAllRows(fetchPage, options = {}) {
  if (typeof fetchPage !== 'function') throw new TypeError('fetchPage must be a function');
  const pageSize = Math.max(1, Math.floor(Number(options.pageSize) || 1000));
  const maxRows = Math.max(pageSize, Math.floor(Number(options.maxRows) || 50000));
  const rows = [];

  for (let offset = 0; offset < maxRows; offset += pageSize) {
    const response = await fetchPage(offset, Math.min(offset + pageSize - 1, maxRows - 1));
    if (response?.error) throw response.error;
    const page = Array.isArray(response?.data) ? response.data : [];
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }

  throw new Error('Paginated query exceeded the safe row cap (' + maxRows + '); refusing to evaluate incomplete evidence.');
}

module.exports = { fetchAllRows };
