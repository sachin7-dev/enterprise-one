import { useEffect } from 'react';

/**
 * Sets the browser document title cleanly for the active view.
 */
export function useDocumentTitle(pageTitle) {
  useEffect(() => {
    document.title = pageTitle ? `${pageTitle} | EnterpriseOne` : 'EnterpriseOne – Smart ERP System';
  }, [pageTitle]);
}
