import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Theo Dõi KPI - Hệ Thống Nội Bộ',
  description: 'Hệ thống quản lý Time Sheet, Lịch làm việc, Xin nghỉ và Kiểm tra KPI (100% lưu cục bộ)',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
