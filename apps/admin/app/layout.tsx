export const metadata = {
  title: 'SnapPrint Pro Admin',
  description: 'Admin dashboard for SnapPrint Pro',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
