import './globals.css';
export const metadata = { title: 'Veltora Global | Smart Global Store', description: 'Worldwide Viral Deals' };
export default function RootLayout({ children }) {
  return <html lang="en"><body className="bg-slate-50 text-slate-900">{children}</body></html>;
}
