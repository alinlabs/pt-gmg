import { useEffect, useRef, useState } from 'react';
import { Columns3, Download, Link2, Rows3, Save } from 'lucide-react';
import { Button } from '@/components';
import {
  getSheetColumnLabel,
  sheetDataToCsv,
} from '@/lib/utilitas/google-workspace';

export interface LocalSheetEditorProps {
  title: string;
  rows: string[][];
  onChange: (rows: string[][]) => void;
  onSave: () => void;
  onConnectGoogle: () => void;
  isSaving: boolean;
  isDirty: boolean;
  canWrite: boolean;
  lastSavedLabel: string | null;
}

export function LocalSheetEditor({
  title,
  rows,
  onChange,
  onSave,
  onConnectGoogle,
  isSaving,
  isDirty,
  canWrite,
  lastSavedLabel,
}: LocalSheetEditorProps) {
  const [activeCell, setActiveCell] = useState<{ r: number; c: number }>({
    r: 0,
    c: 0,
  });
  const inputRefs = useRef<Map<string, HTMLInputElement>>(new Map());

  const colCount = rows[0]?.length ?? 6;
  const activeValue = rows[activeCell.r]?.[activeCell.c] ?? '';
  const activeRefLabel = `${getSheetColumnLabel(activeCell.c)}${activeCell.r + 1}`;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        if (canWrite && !isSaving) {
          onSave();
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canWrite, isSaving, onSave]);

  function updateCell(r: number, c: number, val: string) {
    const next = rows.map((row, rIdx) => {
      if (rIdx !== r) return row;
      const copy = [...row];
      copy[c] = val;
      return copy;
    });
    onChange(next);
  }

  function handleAddRow() {
    onChange([...rows, Array.from({ length: colCount }, () => '')]);
  }

  function handleAddColumn() {
    onChange(rows.map((row) => [...row, '']));
  }

  function handleExportCsv() {
    const csv = sheetDataToCsv(rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    const safeName = title
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '');
    anchor.download = `${safeName || 'spreadsheet'}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function focusCell(r: number, c: number) {
    const boundedR = Math.max(0, Math.min(rows.length - 1, r));
    const boundedC = Math.max(0, Math.min(colCount - 1, c));
    setActiveCell({ r: boundedR, c: boundedC });
    inputRefs.current.get(`${boundedR}:${boundedC}`)?.focus();
  }

  return (
    <div
      data-testid="local-sheet-editor"
      className="flex h-full min-h-0 flex-1 flex-col bg-[var(--warna-latar)]"
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--warna-border)] bg-[var(--warna-permukaan)] px-4 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {canWrite && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddRow}
              >
                <Rows3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Baris</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddColumn}
              >
                <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kolom</span>
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ekspor CSV</span>
          </Button>
          {lastSavedLabel && (
            <span className="text-[var(--warna-teks-muted)]">
              {isDirty ? 'Belum disimpan' : `Tersimpan ${lastSavedLabel}`}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {canWrite && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onConnectGoogle}
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tautkan Google Sheets</span>
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                isLoading={isSaving}
                onClick={onSave}
                data-testid="btn-simpan-sheet"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Simpan</span>
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 border-b border-[var(--warna-border)] bg-[var(--warna-latar)] px-3 py-1.5 text-xs">
        <span className="inline-flex h-7 w-14 shrink-0 items-center justify-center rounded border border-[var(--warna-border)] bg-[var(--warna-permukaan)] font-mono text-[11px] font-semibold text-[var(--warna-aksen-emas)]">
          {activeRefLabel}
        </span>
        <input
          type="text"
          aria-label={`Nilai sel ${activeRefLabel}`}
          value={activeValue}
          readOnly={!canWrite}
          onChange={(e) => updateCell(activeCell.r, activeCell.c, e.target.value)}
          placeholder="Isi nilai sel..."
          className="h-7 min-w-0 flex-1 rounded border border-[var(--warna-border)] bg-[var(--warna-permukaan)] px-2.5 text-xs text-[var(--warna-teks-utama)] placeholder:text-[var(--warna-teks-muted)] focus:border-[var(--warna-aksen-emas)] focus:outline-none"
        />
      </div>

      <div className="gmg-layout-scroll min-h-0 flex-1 overflow-auto">
        <table className="w-full min-w-max border-collapse text-xs">
          <thead className="sticky top-0 z-10 bg-[var(--warna-permukaan-sekunder)]">
            <tr>
              <th className="sticky left-0 z-20 h-8 w-12 border-r border-b border-[var(--warna-border)] bg-[var(--warna-permukaan-sekunder)] text-center font-mono text-[11px] font-medium text-[var(--warna-teks-muted)]">
                #
              </th>
              {Array.from({ length: colCount }, (_, cIdx) => (
                <th
                  key={cIdx}
                  className="h-8 min-w-[140px] border-r border-b border-[var(--warna-border)] px-2 text-center font-mono text-[11px] font-semibold text-[var(--warna-teks-sekunder)]"
                >
                  {getSheetColumnLabel(cIdx)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rIdx) => (
              <tr key={rIdx}>
                <td className="sticky left-0 z-10 h-8 w-12 border-r border-b border-[var(--warna-border)] bg-[var(--warna-permukaan)] text-center font-mono text-[11px] tabular-nums text-[var(--warna-teks-muted)]">
                  {rIdx + 1}
                </td>
                {Array.from({ length: colCount }, (_, cIdx) => {
                  const key = `${rIdx}:${cIdx}`;
                  const isActive = activeCell.r === rIdx && activeCell.c === cIdx;
                  return (
                    <td
                      key={key}
                      className={`h-8 border-r border-b border-[var(--warna-border)] p-0 ${
                        isActive
                          ? 'bg-[var(--warna-permukaan)] ring-1 ring-inset ring-[var(--warna-aksen-emas)]'
                          : 'bg-[var(--warna-latar)]'
                      }`}
                    >
                      <input
                        ref={(el) => {
                          if (el) inputRefs.current.set(key, el);
                          else inputRefs.current.delete(key);
                        }}
                        type="text"
                        data-testid={`sheet-cell-${rIdx}-${cIdx}`}
                        aria-label={`Sel ${getSheetColumnLabel(cIdx)}${rIdx + 1}`}
                        value={row[cIdx] ?? ''}
                        readOnly={!canWrite}
                        onFocus={() => setActiveCell({ r: rIdx, c: cIdx })}
                        onChange={(e) => updateCell(rIdx, cIdx, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            focusCell(rIdx + 1, cIdx);
                          } else if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            focusCell(rIdx + 1, cIdx);
                          } else if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            focusCell(rIdx - 1, cIdx);
                          }
                        }}
                        className="h-8 w-full min-w-[140px] bg-transparent px-2 text-xs text-[var(--warna-teks-utama)] focus:outline-none"
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
