import { useTheme } from '../theme.js';

export default function ThemeToggle({ className = '' }) {
  const { theme, toggle } = useTheme();
  const dark = theme === 'dark';
  return (
    <button className={`textlink theme-toggle ${className}`} onClick={toggle}>
      {dark ? 'Switch to light mode' : 'Switch to dark mode'}
    </button>
  );
}

