'use client';

import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

const SearchContext = createContext();

export const useSearch = () => {
  const context = useContext(SearchContext);
  if (!context) {
    throw new Error('useSearch must be used within a SearchProvider');
  }
  return context;
};

export const SearchProvider = ({ children }) => {
  const workspaceFetch = useWorkspaceFetch();
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchFailed, setSearchFailed] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const router = useRouter();

  const timer = useRef(null);
  const request = useRef(null);
  useEffect(() => () => {
    clearTimeout(timer.current);
    request.current?.abort();
  }, []);

  // Debounced search function
  const performSearch = useCallback(async (query) => {
    if (!query || query.trim().length < 2) {
      setSearchResults([]);
      setShowResults(false);
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    setSearchFailed(false);
    setIsSearching(true);
    setShowResults(true);

    try {
      if (!navigator.onLine) throw new Error('Online search unavailable');
      const response = await workspaceFetch(`/api/search?q=${encodeURIComponent(query.trim())}&limit=10`, { signal: controller.signal, cache: 'no-store' });
      
      if (controller.signal.aborted) return;
      if (response.ok) {
        const data = await response.json();
        if (controller.signal.aborted) return;
        setSearchResults(data.results || []);
      } else {
        setSearchFailed(true);
        setSearchResults([]);
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      setSearchFailed(true);
      setSearchResults([]);
    } finally {
      if (!controller.signal.aborted) setIsSearching(false);
    }
  }, [workspaceFetch]);

  // Handle search input change with debouncing
  const handleSearchChange = useCallback((value) => {
    setSearchTerm(value);
    setSearchResults([]);
    setSearchFailed(false);
    setShowResults(false);
    
    // Debounce search requests
    clearTimeout(timer.current);
    request.current?.abort();
    setIsSearching(false);
    if (value.trim().length < 2) return;
    timer.current = setTimeout(() => {
      performSearch(value);
    }, 300);

  }, [performSearch]);

  useEffect(() => {
    function refresh() {
      if (searchTerm.trim().length >= 2) handleSearchChange(searchTerm);
    }
    window.addEventListener('offline', refresh);
    window.addEventListener('online', refresh);
    return () => {
      window.removeEventListener('offline', refresh);
      window.removeEventListener('online', refresh);
    };
  }, [handleSearchChange, searchTerm]);

  // Navigate to detailed search results
  const goToSearchResults = (query) => {
    if (query && query.trim()) {
      setShowResults(false);
      router.push(`/search?q=${encodeURIComponent(query.trim())}`);
    }
  };

  // Select a search result
  const selectResult = (result) => {
    setShowResults(false);
    setSearchTerm('');
    
    // Navigate based on result type
    switch (result.type) {
      case 'product':
        router.push(`/products?highlight=${result.id}`);
        break;
      case 'category':
        router.push(`/products?category=${result.id}`);
        break;
      case 'user':
        // User directory pages are not available yet. Keep the matching profile visible.
        setSearchTerm(result.title);
        setSearchResults([result]);
        setShowResults(true);
        break;
      default:
        router.push('/products');
    }
  };

  // Clear search
  const clearSearch = () => {
    clearTimeout(timer.current);
    request.current?.abort();
    setIsSearching(false);
    setSearchTerm('');
    setSearchResults([]);
    setShowResults(false);
  };

  const value = {
    searchTerm,
    searchResults,
    searchFailed,
    isSearching,
    showResults,
    handleSearchChange,
    goToSearchResults,
    selectResult,
    clearSearch,
    setShowResults
  };

  return (
    <SearchContext.Provider value={value}>
      {children}
    </SearchContext.Provider>
  );
};