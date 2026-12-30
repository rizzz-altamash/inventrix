import { publicUrl } from '@/lib/seo';

export default function robots() {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: new URL('sitemap.xml', publicUrl).href,
  };
}
