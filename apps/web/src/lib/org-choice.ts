const LAST_ORGANIZATION_KEY = '231cloud:last-organization';

export interface OrganizationRef {
  id: string;
}

/**
 * Which organization `/dashboard` opens: the last one used, while still a member,
 * otherwise the personal organization.
 */
export function chooseOrganization(
  organizations: readonly OrganizationRef[],
  lastUsed: string | null,
  personalOrganizationId: string,
): string {
  if (lastUsed && organizations.some((org) => org.id === lastUsed)) return lastUsed;
  return personalOrganizationId;
}

/** Only an organization id is stored in the browser, never anything about the session. */
export function readLastOrganization(): string | null {
  try {
    return window.localStorage.getItem(LAST_ORGANIZATION_KEY);
  } catch {
    return null;
  }
}

export function rememberLastOrganization(id: string): void {
  try {
    window.localStorage.setItem(LAST_ORGANIZATION_KEY, id);
  } catch {
    // Private mode or storage disabled: /dashboard falls back to the personal organization.
  }
}
