'use client';

import { ChevronDown, Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from './ThemeProvider';

const choices = { system: ['System', Monitor], light: ['Light', Sun], dark: ['Dark', Moon] };

export default function ThemeSelector({ compact = false }) {
  const theme = useTheme();
  if (!theme) return null;
  const [label, Icon] = choices[theme.value];
  return (
    <label className="theme-selector" title={`Appearance (${label})`}>
      <Icon aria-hidden size={18} />
      {!compact && <span aria-hidden className="hidden min-w-20 items-center justify-between gap-2 sm:flex">
        {label}<ChevronDown size={14} />
      </span>}
      <select aria-label="Appearance" value={theme.value} onChange={event => theme.choose(event.target.value)}>
        {Object.entries(choices).map(([key, [name]]) => <option key={key} value={key}>{name}</option>)}
      </select>
    </label>
  );
}
