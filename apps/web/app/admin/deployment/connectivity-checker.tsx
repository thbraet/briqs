'use client';

import { useState } from 'react';
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { ConnectivityResult } from './actions';

interface ConnectivityCheckerProps {
  checkConnectivity: () => Promise<ConnectivityResult>;
}

export function ConnectivityChecker({ checkConnectivity }: ConnectivityCheckerProps) {
  const [result, setResult] = useState<ConnectivityResult | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleCheck() {
    setLoading(true);
    try {
      const r = await checkConnectivity();
      setResult(r);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        {loading ? (
          <>
            <Loader2 size={16} className="animate-spin" aria-hidden={true} style={{ color: '#78716C' }} />
            <Badge variant="secondary">Checking...</Badge>
          </>
        ) : result ? (
          result.status === 'connected' ? (
            <>
              <CheckCircle2 size={16} aria-hidden={true} style={{ color: '#16A34A' }} />
              <Badge style={{ backgroundColor: '#DCFCE7', color: '#16A34A', border: '1px solid #16A34A' }}>
                Connected
              </Badge>
            </>
          ) : (
            <>
              <XCircle size={16} aria-hidden={true} style={{ color: 'var(--color-destructive)' }} />
              <Badge variant="destructive">Disconnected</Badge>
            </>
          )
        ) : null}
      </div>

      {result && (
        <p className="text-sm" style={{ color: result.status === 'connected' ? '#16A34A' : 'var(--color-destructive)' }}>
          {result.message}
        </p>
      )}

      {result?.checkedAt && (
        <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
          Last checked: {new Date(result.checkedAt).toLocaleTimeString()}
        </p>
      )}

      <div>
        <Button
          variant="outline"
          onClick={handleCheck}
          disabled={loading}
          className="flex items-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 size={14} className="animate-spin" aria-hidden={true} />
              Checking...
            </>
          ) : (
            'Check Connection'
          )}
        </Button>
      </div>
    </div>
  );
}
