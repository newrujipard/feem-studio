import React from 'react';
import type { SectionDef } from '../../src/shared/templates';
import type { SectionState } from '../../src/shared/types';

export const FieldsPanel: React.FC<{ def: SectionDef; s: SectionState; onChange: (s: SectionState) => void }> = ({ def, s, onChange }) => {
  if (s.presetId === 'none' || def.fields.length === 0) return null;
  const set = (k: string, v: string) => onChange({ ...s, fields: { ...s.fields, [k]: v } });
  return (
    <div className="fields">
      {def.fields.map(f => (
        <label key={f.key} className={f.required && !(s.fields[f.key] ?? '').trim() ? 'need' : ''}>
          <span>{f.label}{f.required ? ' *' : ''}</span>
          {f.multiline
            ? <textarea data-testid={`field-${s.sectionId}-${f.key}`} rows={3} value={s.fields[f.key] ?? ''} placeholder={f.placeholder} onChange={e => set(f.key, e.target.value)} />
            : <input data-testid={`field-${s.sectionId}-${f.key}`} value={s.fields[f.key] ?? ''} placeholder={f.placeholder} onChange={e => set(f.key, e.target.value)} />}
        </label>
      ))}
    </div>
  );
};
