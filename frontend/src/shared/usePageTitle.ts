import { useEffect } from 'react'

/** Names the page in the tab; the shell reads it out when the page changes. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} – worklane`
  }, [title])
}
