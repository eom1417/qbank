import type { ReactNode } from 'react';

interface TextTableProps {
  /** The header row's cells. */
  header: readonly ReactNode[];
  rows: readonly (readonly ReactNode[])[];
}

/** A table that came as text (a lab panel), scrolling sideways on a narrow screen (DF-17). */
export function TextTable({ header, rows }: TextTableProps) {
  return (
    <div className="qb-table-wrap">
      <table className="qb-table">
        <thead>
          <tr>
            {header.map((cell, at) => (
              <th key={at} scope="col" dir="auto">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, at) => (
            <tr key={at}>
              {row.map((cell, column) => (
                <td key={column} dir="auto">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
