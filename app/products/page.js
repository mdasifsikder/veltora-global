import { redirect } from 'next/navigation';

// Keep the public catalog reachable through a stable, shareable URL.
// The live catalog currently renders on the home page; preserve that source
// of truth instead of creating a second catalog implementation.
export const metadata = {
  title: 'Shop Products | Veltora Global',
  description: 'Discover products and compare verified seller offers on Veltora Global.',
  robots: {
    index: false,
    follow: true,
  },
};

export default function ProductsPage() {
  redirect('/#catalog');
}
