import { publicUrl } from './seo.js';

const developer = { '@id': publicUrl + '#developer' };
const application = { '@id': publicUrl + '#application' };
const repository = 'https://github.com/rizzz-altamash/inventrix';

// Only public, static homepage information belongs in this graph.
export function homepageGraph(imageUrl) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': publicUrl + '#website',
        name: 'Inventrix',
        url: publicUrl,
        inLanguage: 'en',
        image: publicUrl + 'favicon.ico',
        mainEntity: application,
        creator: developer,
      },
      {
        '@type': 'WebApplication',
        ...application,
        name: 'Inventrix',
        url: publicUrl,
        image: imageUrl,
        creator: developer,
        applicationCategory: 'BusinessApplication',
        browserRequirements: 'JavaScript is required for interactive features. Offline inventory requires local browser storage and an initial online sync.',
        description: 'AI-powered inventory management software for teams to track stock, record movements and review supplier agreements with MIRA.',
        featureList: [
          'Product tracking, stock movements and inventory reports',
          'Offline stock movement queue with automatic retries on reconnect',
          'Organization workspaces with role-based permissions',
          'Read-only MIRA assistant for inventory questions and cited supplier document answers',
        ],
        award: 'Flipr National Hackathon 2025 Gold for the original inventory management system, before MIRA was added',
        potentialAction: {
          '@type': 'ViewAction',
          name: 'View demo accounts',
          target: publicUrl + 'auth/signin#demo',
        },
      },
      {
        '@type': 'Person',
        ...developer,
        name: 'Altamash Rizwi',
        url: 'https://rizwi.in/',
        sameAs: [
          'https://github.com/rizzz-altamash',
          'https://www.linkedin.com/in/md-altamash-rizwi',
        ],
      },
      {
        '@type': 'SoftwareSourceCode',
        '@id': repository + '#source',
        name: 'Inventrix source code',
        codeRepository: repository,
        targetProduct: application,
        author: developer,
      },
    ],
  };
}

export function serializeJsonLd(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}
