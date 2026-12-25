import Head from 'next/head';
import { useRouter } from 'next/router';
import { SITE, seoFor } from '../lib/seo';

// Everything a browser tab or a shared link shows. `meta` overrides the page's entry in lib/seo.js.
export default function PageHead({ meta }) {
  const path = useRouter().asPath.split(/[?#]/)[0].replace(/\/$/, '');
  const { title, description, image } = seoFor(path, meta);
  return (
    <Head>
      <link rel="icon" href="/images/pfp.jpg" />
      <title>{path ? `${title} | Ritvik` : 'Ritvik'}</title>
      <meta name="description" content={path ? description : 'Ritvik Gupta — Computer Engineering @ UIUC. Electrical hardware and circuit design.'} />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content="Ritvik Gupta" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={SITE + path} />
      <meta property="og:image" content={SITE + image} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={title} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={SITE + image} />
    </Head>
  );
}
