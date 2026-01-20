export function exportToCSV(data: Record<string, any>[], filename: string, headers: { key: string; label: string }[]) {
  if (!data || data.length === 0) {
    return;
  }

  const BOM = '\uFEFF';
  
  const headerRow = headers.map(h => `"${h.label}"`).join(',');
  
  const rows = data.map(row => {
    return headers.map(h => {
      const value = row[h.key];
      if (value === null || value === undefined) {
        return '""';
      }
      const stringValue = String(value).replace(/"/g, '""');
      return `"${stringValue}"`;
    }).join(',');
  });

  const csvContent = BOM + headerRow + '\n' + rows.join('\n');
  
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function formatDateForExport(date: string | Date | null | undefined): string {
  if (!date) return '';
  const d = new Date(date);
  return d.toLocaleDateString('en-GB');
}

export function formatNumberForExport(num: string | number | null | undefined): string {
  if (num === null || num === undefined) return '';
  return String(num);
}
