'use client';

import type { Project } from '@231cloud/contracts/projects';
import { createContext, useContext } from 'react';

export interface ProjectValue {
  project: Project;
  /** Loads the project again (after a rename). */
  reload: () => Promise<void>;
}

export const ProjectContext = createContext<ProjectValue | null>(null);

/** The project of the current page; only inside the project layout. */
export function useProject(): ProjectValue {
  const value = useContext(ProjectContext);
  if (!value) throw new Error('useProject outside the project layout');
  return value;
}
