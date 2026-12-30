import LandingPage from './LandingPage';
import { publicUrl } from '@/lib/seo';

export const metadata = {
  alternates: { canonical: publicUrl },
  robots: { index: true, follow: true },
};

export default function Home() {
  return <LandingPage />;
}
