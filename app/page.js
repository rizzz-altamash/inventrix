import LandingPage from './LandingPage';
import { publicUrl } from '@/lib/seo';
import { homepageGraph, serializeJsonLd } from '@/lib/structuredData';

const title = 'Inventrix | AI Inventory Management Software';
const description = 'Track stock, queue movements offline and ask MIRA to compare inventory with supplier agreements. Explore Inventrix with a sample workspace.';
const image = {
  url: new URL('inventrix-share.png', publicUrl).href,
  alt: 'Inventrix inventory management with offline stock tracking and the MIRA assistant, illustrated by stacked blue and white cartons.',
};

export const metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: publicUrl },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    siteName: 'Inventrix',
    url: publicUrl,
    title,
    description,
    images: [{ ...image, width: 1200, height: 630, type: 'image/png' }],
  },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(homepageGraph(image.url)) }} />
      <LandingPage />
    </>
  );
}
