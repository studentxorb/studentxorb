import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary';
  children: React.ReactNode;
}

export default function Button({ variant = 'primary', className = '', children, ...rest }: ButtonProps) {
  const base = 'px-4 py-2 rounded font-medium focus:outline-none transition-colors';
  const styles = {
    primary: 'bg-accent text-white hover:bg-accent/90',
    secondary: 'bg-gray-200 text-charcoal hover:bg-gray-300',
  }[variant];
  return (
    <button className={`${base} ${styles} ${className}`} {...rest}>
      {children}
    </button>
  );
}
