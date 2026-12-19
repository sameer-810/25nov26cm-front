// The role the Members list shows: the custom role saved on the member (Intern), otherwise the
// label of the built-in role it works as.
export function shownRole(
  m: { role: string; roleId?: string | null },
  labels: Record<string, string>,
  roles?: Array<{ _id: string; roleName: string }>,
): string {
  const custom = m.roleId && roles?.find((r) => String(r._id) === String(m.roleId));
  return custom ? custom.roleName : labels[m.role] || m.role;
}
