import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'PERSPICACIOUS — Hybrid Vision Intelligence',
  description: 'Advanced AI system with Vision, Reasoning, Memory, and Voice capabilities',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#030712] bg-grid text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
