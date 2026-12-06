export const metadata = {
  title: 'Owner Control Center',
  description: 'Private Veltora Global owner administration.',
  alternates: { canonical: '/admin' },
  robots: { index: false, follow: false, noarchive: true, nosnippet: true },
};

export default function AdminLayout({ children }) {
  return children;
}
