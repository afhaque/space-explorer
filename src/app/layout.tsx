import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Space Explorer',
  description: 'Navigate through space, dodge asteroids and aliens!',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
