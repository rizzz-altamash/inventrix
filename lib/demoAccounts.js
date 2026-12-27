// Public sample logins shared by the auth cards and the operator seed.
// Never add real credentials, API keys or business email addresses here.
function workspace(slug, name, domain, people) {
  return {
    slug, name,
    accounts: people.map(([name, password], i) => ({
      name, password, label: i ? 'Staff ' + i : 'Admin',
      role: i ? 'staff' : 'admin',
      email: (i ? 'staff' + i : 'admin') + '@' + domain + '.example'
    }))
  };
}

export const demoOrganizations = [
  workspace('demo-juniper-retail', 'Juniper Retail', 'juniper', [
    ['Anaya Kapoor', 'Juniper!Desk1'], ['Dev Mehta', 'Juniper!Stock2'], ['Tara Das', 'Juniper!Floor3']
  ]),
  workspace('demo-harborline-supply', 'Harborline Supply', 'harborline', [
    ['Kabir Shah', 'Harbor!Desk1'], ['Ira Rao', 'Harbor!Stock2'], ['Neel Roy', 'Harbor!Floor3']
  ])
];

export function isDemoEmail(email) {
  return demoOrganizations.some(org => org.accounts.some(row => row.email === email));
}
