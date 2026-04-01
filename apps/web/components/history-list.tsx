'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Skeleton } from '@/components/ui/skeleton';

interface HistoryItem {
  id: string;
  amount: number;
  reason: string | null;
  createdAt: string;
  personName: string | null;
  sourceCommand: string | null;
}

interface HistoryListProps {
  tab: 'given' | 'received';
  groupId: string;
}

function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSeconds = Math.floor(diffMs / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSeconds < 60) return 'just now';
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

function HistoryItemRow({ item }: { item: HistoryItem }) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        padding: '8px 0',
        borderBottom: '1px solid var(--color-border)',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1 }}>
        <span
          style={{
            fontSize: '14px',
            fontWeight: 400,
            color: 'var(--color-text)',
            lineHeight: 1.5,
          }}
        >
          {item.personName ?? 'Unknown'}
        </span>
        {item.reason && (
          <span
            style={{
              fontSize: '14px',
              fontWeight: 400,
              color: 'var(--color-muted)',
              lineHeight: 1.5,
            }}
          >
            {item.reason}
          </span>
        )}
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: '2px',
          flexShrink: 0,
          marginLeft: '16px',
        }}
      >
        <span
          style={{
            fontSize: '14px',
            fontWeight: 600,
            color: 'var(--color-text)',
            lineHeight: 1.5,
          }}
        >
          🧱 {item.amount}
        </span>
        <span
          style={{
            fontSize: '12px',
            fontWeight: 400,
            color: 'var(--color-muted)',
            lineHeight: 1.4,
          }}
        >
          {formatRelativeTime(item.createdAt)}
        </span>
      </div>
    </div>
  );
}

function HistoryLoadingSkeleton() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            padding: '8px 0',
            borderBottom: '1px solid var(--color-border)',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1 }}>
            <Skeleton style={{ height: '16px', width: '140px' }} />
            <Skeleton style={{ height: '14px', width: '220px' }} />
          </div>
          <div
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}
          >
            <Skeleton style={{ height: '16px', width: '40px' }} />
            <Skeleton style={{ height: '12px', width: '60px' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function HistoryList({ tab, groupId }: HistoryListProps) {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const fetchPage = useCallback(
    async (cursor?: string) => {
      const params = new URLSearchParams({ tab, groupId });
      if (cursor) params.set('cursor', cursor);

      const res = await fetch(`/api/history?${params.toString()}`);
      if (!res.ok) return null;
      return res.json() as Promise<{ items: HistoryItem[]; nextCursor: string | null }>;
    },
    [tab, groupId],
  );

  // Initial fetch on mount
  useEffect(() => {
    setLoading(true);
    setItems([]);
    setNextCursor(null);

    fetchPage().then((data) => {
      if (data) {
        setItems(data.items);
        setNextCursor(data.nextCursor);
      }
      setLoading(false);
    });
  }, [fetchPage]);

  // IntersectionObserver for infinite scroll (D-05)
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting && nextCursor && !loadingMore) {
          setLoadingMore(true);
          fetchPage(nextCursor).then((data) => {
            if (data) {
              setItems((prev) => [...prev, ...data.items]);
              setNextCursor(data.nextCursor);
            }
            setLoadingMore(false);
          });
        }
      },
      { threshold: 0.1 },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [nextCursor, loadingMore, fetchPage]);

  if (loading) {
    return <HistoryLoadingSkeleton />;
  }

  // Empty states per UI-SPEC copywriting contract
  if (items.length === 0) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '240px',
          textAlign: 'center',
          gap: '8px',
        }}
      >
        <h3
          style={{ fontSize: '20px', fontWeight: 600, color: 'var(--color-text)', lineHeight: 1.2 }}
        >
          {tab === 'given' ? 'Nothing given yet.' : 'Nothing received yet.'}
        </h3>
        <p style={{ fontSize: '14px', color: 'var(--color-muted)', maxWidth: '320px', lineHeight: 1.5 }}>
          {tab === 'given'
            ? 'When you give briqs in Teams, they\'ll appear here.'
            : 'When someone gives you briqs in Teams, they\'ll appear here.'}
        </p>
      </div>
    );
  }

  return (
    <div>
      <div>
        {items.map((item) => (
          <HistoryItemRow key={item.id} item={item} />
        ))}
      </div>

      {/* Sentinel div for IntersectionObserver — triggers next page load */}
      <div ref={sentinelRef} style={{ height: '1px' }} />

      {loadingMore && (
        <div style={{ padding: '16px 0' }}>
          <HistoryLoadingSkeleton />
        </div>
      )}
    </div>
  );
}
