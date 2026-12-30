'use client';

import { useEffect, useState } from 'react';
import { Package, Search, Tags, UserRound, X } from 'lucide-react';
import { useSearch } from '@/context/SearchContext';
import { formatDisplayCurrency } from '@/lib/utils';
import { SearchInput } from '../ui/Input';
import { Modal } from '../ui/Overlays';
import { IconButton } from '../ui/Button';

export default function WorkspaceSearch() {
  const [open, setOpen] = useState(false);
  const { searchTerm, handleSearchChange, clearSearch, isSearching, searchFailed,
    showResults, setShowResults, searchResults, selectResult, goToSearchResults } = useSearch();

  useEffect(() => {
    function shortcut(event) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k' ||
          event.altKey || event.shiftKey || event.defaultPrevented ||
          document.querySelector('dialog[open], [role="dialog"], [role="menu"]')) return;
      event.preventDefault();
      setOpen(true);
    }
    document.addEventListener('keydown', shortcut);
    return () => document.removeEventListener('keydown', shortcut);
  }, []);

  function close() {
    clearSearch();
    setOpen(false);
  }

  return <>
    <button id="workspace-search-trigger" type="button" aria-label="Search workspace" aria-haspopup="dialog" aria-keyshortcuts="Control+k Meta+k"
      onClick={() => setOpen(true)}
      className="ui-focus flex size-control shrink-0 items-center justify-center gap-2 rounded-control text-secondary hover:bg-selected md:w-full md:justify-start md:border md:border-edge md:bg-surface-secondary md:px-3">
      <Search size={18} aria-hidden className="shrink-0" />
      <span className="hidden flex-1 truncate text-left text-sm text-muted md:block">Search products, SKUs…</span>
      <kbd className="hidden rounded border border-edge bg-surface px-1.5 py-0.5 font-sans text-xs text-muted xl:inline">Ctrl K</kbd>
    </button>
    <Modal open={open} onClose={close} title="Search workspace">
      <form className="relative" onSubmit={event => {
        event.preventDefault();
        if (searchTerm.trim()) {
          goToSearchResults(searchTerm);
          close();
        }
      }}>
        <SearchInput aria-label="Search products, categories or SKUs" placeholder="Product, category or SKU"
          value={searchTerm} onChange={event => {
            setShowResults(false);
            handleSearchChange(event.target.value);
          }} autoComplete="off" className="pr-11 [&::-webkit-search-cancel-button]:hidden" />
        {searchTerm && <IconButton label="Clear search" className="absolute right-0 top-0" onClick={event => {
          event.currentTarget.form.querySelector('input').focus();
          clearSearch();
        }}><X aria-hidden size={16} /></IconButton>}
      </form>
      <p role="status" className="my-3 text-sm text-secondary">
        {searchTerm.trim().length < 2 ? 'Enter at least two characters to search online.' :
          !showResults || isSearching ? 'Searching…' : searchFailed ? 'Online search unavailable' :
            !searchResults.length ? 'No results found' : `Showing ${searchResults.length} ${searchResults.length === 1 ? 'match' : 'matches'} · up to 10 online`}
      </p>
      {showResults && !isSearching && searchTerm.trim().length >= 2 && searchResults.map(result => {
        const Icon = result.type === 'category' ? Tags : result.type === 'user' ? UserRound : Package;
        return <button type="button" key={result.type + result.id} onClick={() => {
          selectResult(result);
          if (result.type !== 'user') setOpen(false);
        }} className="ui-focus flex w-full items-start gap-3 rounded-control border-b border-divider px-2 py-3 text-left hover:bg-selected">
          <Icon size={18} aria-hidden className="mt-0.5 shrink-0 text-accent" />
          <span className="min-w-0 text-sm text-secondary [overflow-wrap:anywhere]">
            <span className="block font-medium text-heading">{result.title}</span>
            <span className="capitalize">{result.type}</span>
            {result.subtitle && result.subtitle.toLowerCase() !== result.type && <> &middot; {result.subtitle}</>}
            {result.description && <span className="block text-xs">{result.description}</span>}
            {result.type === 'product' && <span className="numeric block text-xs">
              {formatDisplayCurrency(result.price)} · Stock {result.stock}
            </span>}
          </span>
        </button>;
      })}
      {showResults && !isSearching && searchResults.length > 0 &&
        <button className="ui-focus mt-2 min-h-control w-full rounded-control text-sm font-medium text-accent hover:bg-selected"
          onClick={() => { goToSearchResults(searchTerm); close(); }}>Open search page</button>}
    </Modal>
  </>;
}
