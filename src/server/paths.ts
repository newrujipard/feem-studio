import { homedir } from 'node:os';
import { join } from 'node:path';

export const studioRoot = (): string => process.env.FEEM_STUDIO_ROOT || join(homedir(), 'Feem Studio');
export const projectsDir = (): string => join(studioRoot(), 'Projects');
export const mediaDir = (projectId: string): string => join(studioRoot(), 'Media', projectId);
export const exportsDir = (): string => join(studioRoot(), 'Exports');
