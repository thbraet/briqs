import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface BalanceCardsProps {
  receivedBalance: number;
  giveableBalance: number;
  groupName: string;
}

export function BalanceCards({ receivedBalance, giveableBalance, groupName }: BalanceCardsProps) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gap: '24px',
      }}
      className="balance-cards"
    >
      {/* Received Balance card (DASH-01) */}
      <Card
        style={{
          backgroundColor: 'var(--color-dominant)',
          border: '1px solid var(--color-border)',
          padding: '16px',
        }}
      >
        <CardContent style={{ padding: 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span
              style={{
                fontSize: '12px',
                fontWeight: 600,
                color: 'var(--color-muted)',
                lineHeight: 1.4,
              }}
            >
              Received Balance
            </span>
            <span
              style={{
                fontSize: '32px',
                fontWeight: 600,
                color: 'var(--color-text)',
                lineHeight: 1.1,
              }}
            >
              {receivedBalance}
            </span>
            <Badge variant="outline" style={{ width: 'fit-content' }}>
              {groupName}
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Daily Allocation card (DASH-02) */}
      <Card
        style={{
          backgroundColor: 'var(--color-dominant)',
          border: '1px solid var(--color-border)',
          padding: '16px',
        }}
      >
        <CardContent style={{ padding: 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span
              style={{
                fontSize: '12px',
                fontWeight: 600,
                color: 'var(--color-muted)',
                lineHeight: 1.4,
              }}
            >
              Daily Allocation
            </span>
            <span
              style={{
                fontSize: '32px',
                fontWeight: 600,
                color: 'var(--color-text)',
                lineHeight: 1.1,
              }}
            >
              {giveableBalance}
            </span>
            <span
              style={{
                fontSize: '12px',
                fontWeight: 400,
                color: 'var(--color-muted)',
                lineHeight: 1.4,
              }}
            >
              remaining today
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
