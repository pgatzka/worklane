import { useOutletContext } from 'react-router'
import type { Project } from '../api/types.ts'

/** The project of the address, on the pages below ProjectRoute. */
export function useProject() {
  return useOutletContext<Project>()
}
