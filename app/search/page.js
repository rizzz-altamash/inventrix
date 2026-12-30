'use client';

import { Suspense, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Layout from '../../components/Layout/Layout';

import { Search } from 'lucide-react';
import { useSearch } from '@/context/SearchContext';
import { useAuth } from '@/hooks/useAuth';
import { canNavigate } from '@/components/Layout/navigation';
import { PageHeader, Card } from '@/components/ui/Surface';
import { EmptyState, LoadingState } from '@/components/ui/Feedback';
import Button from '@/components/ui/Button';

function SearchResults() {
  const searchParams = useSearchParams();
  const query = searchParams.get('q')?.trim() || '';
  const { session } = useAuth(['view_inventory']);
  const { handleSearchChange, setShowResults } = useSearch();
  const allowed = canNavigate(session?.user, 'view_inventory');
  useEffect(() => {
    if (allowed && query.length >= 2) {
      handleSearchChange(query);
      document.getElementById('workspace-search-trigger')?.click();
    }
  }, [allowed, query, handleSearchChange]);
  if (!allowed) return <LoadingState label="Checking access" />;

  function openSearch() {
    setShowResults(false);
    handleSearchChange(query);
    document.getElementById('workspace-search-trigger')?.click();
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Search" />
      <Card className="[overflow-wrap:anywhere]">
        <EmptyState icon={Search} title={query || 'Search your workspace'}
          description="Open workspace search to see matching products, categories and SKUs.">
          <Button onClick={openSearch} aria-haspopup="dialog">Open workspace search</Button>
        </EmptyState>
      </Card>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Layout>
      <Suspense fallback={<LoadingState label="Loading search" />}>
        <SearchResults />
      </Suspense>
    </Layout>
  );
}
