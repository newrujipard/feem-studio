import React from 'react';
import { templateFor } from '../../src/shared/templates';
import type { Project, SectionState } from '../../src/shared/types';
import { SectionCard } from './SectionCard';

export const StructureBoard: React.FC<{ project: Project; selected: string | null; onSection: (s: SectionState) => void; onSeek: (sectionId: string) => void; onAddSelected: (sectionId: string) => void }> =
  ({ project, selected, onSection, onSeek, onAddSelected }) => {
    const defs = new Map(templateFor(project.reviewType).map(d => [d.id, d]));
    const counts: Record<string, number> = {};
    return (
      <main className="col board">
        <h3>โครงรีวิว</h3>
        {project.sections.map(s => {
          const def = defs.get(s.sectionId)!;
          let label = def.label;
          if (def.group && s.enabled && s.placements.length) label = def.label.replace(/\d+$/, String((counts[def.group] = (counts[def.group] ?? 0) + 1)));
          return <SectionCard key={s.sectionId} project={project} def={def} s={s} label={label} selected={selected} onChange={onSection} onSeek={() => onSeek(s.sectionId)} onAddSelected={() => onAddSelected(s.sectionId)} />;
        })}
      </main>
    );
  };
