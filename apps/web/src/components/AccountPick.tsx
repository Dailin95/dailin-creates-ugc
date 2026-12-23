import { platformName, type Account } from '../lib/accounts';

/** Elegir en qué cuenta va una fecha. Vacío = tus cuentas de siempre. */
export function AccountPick({ accounts, value, onChange }: { accounts: Account[]; value: string; onChange: (id: string) => void }) {
  if (!accounts.length) return null;
  return (
    <label>
      Cuenta
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Mis cuentas de siempre</option>
        {accounts.filter((a) => a.status !== 'closed' || a.id === value).map((a) => (
          <option key={a.id} value={a.id}>
            @{a.handle} · {platformName(a.platform)}{a.brand ? ` · ${a.brand.name}` : ''}
          </option>
        ))}
      </select>
    </label>
  );
}
