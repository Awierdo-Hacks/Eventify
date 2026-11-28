import { WaitlistForm } from './WaitlistForm';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function WaitlistPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const typeParam = first(params.type)?.toLowerCase();
  const initialType =
    typeParam === 'provider' || typeParam === 'dienstverlener' || typeParam === 'pro'
      ? 'PROVIDER'
      : typeParam === 'customer' || typeParam === 'klant'
        ? 'CUSTOMER'
        : null;
  const source = (first(params.ref) || first(params.utm_source) || '').slice(0, 80) || null;

  return <WaitlistForm initialType={initialType} source={source} />;
}
