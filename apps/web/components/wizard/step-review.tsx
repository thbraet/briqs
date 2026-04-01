'use client';

import { useState, useEffect } from 'react';
import { Check, CheckCircle, AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { goLive } from '@/app/admin/wizard/actions';

interface GroupData {
  id: string;
  name: string;
  timezone: string;
  dailyAllocation: number;
  summaryTime: string | null;
  summaryChannelConversationId: string | null;
  customEmoji: string | null;
  minSummaryThreshold: number;
  _count?: {
    memberships: number;
  };
}

interface ChecklistRowProps {
  label: string;
  value: string;
  passes: boolean;
}

function ChecklistRow({ label, value, passes }: ChecklistRowProps) {
  return (
    <div
      className="flex items-center gap-3 px-4 py-3 rounded-lg"
      style={{ backgroundColor: passes ? '#FEF3C7' : 'transparent' }}
    >
      <span className="shrink-0">
        {passes ? (
          <CheckCircle className="w-5 h-5" style={{ color: '#D97706' }} />
        ) : (
          <AlertTriangle className="w-5 h-5" style={{ color: '#78716C' }} />
        )}
      </span>
      <div className="flex-1 min-w-0">
        <span className="text-xs font-semibold block" style={{ color: '#78716C' }}>
          {label}
        </span>
        <span className="text-sm truncate block" style={{ color: '#1C1917' }}>
          {value}
        </span>
      </div>
    </div>
  );
}

interface Props {
  groupId: string;
}

export default function StepReview({ groupId }: Props) {
  const [group, setGroup] = useState<GroupData | null>(null);
  const [memberCount, setMemberCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isGoingLive, setIsGoingLive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Fetch group details for the review
    fetch(`/api/groups/${groupId}/summary`)
      .then((res) => {
        if (res.ok) return res.json();
        return null;
      })
      .then((data) => {
        if (data) {
          setGroup(data.group);
          setMemberCount(data.memberCount ?? 0);
        }
      })
      .catch(() => {
        // Non-fatal — show defaults
      })
      .finally(() => setIsLoading(false));
  }, [groupId]);

  async function handleGoLive() {
    setIsGoingLive(true);
    setError(null);
    try {
      await goLive(groupId);
      // goLive redirects to /admin/settings — toast shown after redirect
    } catch (err) {
      // Check if it's a Next.js redirect (which throws internally)
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('NEXT_REDIRECT')) {
        setError(msg || 'Something went wrong. Please try again.');
        setIsGoingLive(false);
      }
      // If NEXT_REDIRECT — navigation is happening, keep spinner
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: '#D97706' }} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold mb-1" style={{ color: '#1C1917' }}>
          Everything looks good.
        </h2>
        <p className="text-sm" style={{ color: '#78716C' }}>
          Review your setup before going live.
        </p>
      </div>

      {/* Checklist */}
      <div className="space-y-2">
        <ChecklistRow
          label="Group name"
          value={group?.name ?? '—'}
          passes={!!group?.name}
        />
        <ChecklistRow
          label="Timezone"
          value={group?.timezone ?? '—'}
          passes={!!group?.timezone}
        />
        <ChecklistRow
          label="Daily allocation"
          value={group ? `${group.dailyAllocation} briqs/day` : '—'}
          passes={!!(group && group.dailyAllocation > 0)}
        />
        <ChecklistRow
          label="Members"
          value={`${memberCount} member${memberCount !== 1 ? 's' : ''} added`}
          passes={memberCount >= 0}
        />
        <ChecklistRow
          label="Summary channel"
          value={group?.summaryChannelConversationId ? 'Channel selected' : 'Not selected (optional)'}
          passes={!!group?.summaryChannelConversationId}
        />
        <ChecklistRow
          label="Summary time"
          value={group?.summaryTime ?? 'Not configured'}
          passes={!!group?.summaryTime}
        />
        <ChecklistRow
          label="Briq emoji"
          value={group?.customEmoji ?? 'Default brick emoji'}
          passes={true}
        />
      </div>

      {error && (
        <p className="text-sm" style={{ color: '#DC2626' }}>
          {error}
        </p>
      )}

      {/* Go Live button */}
      <div className="pt-2">
        <button
          type="button"
          onClick={handleGoLive}
          disabled={isGoingLive}
          className="w-full rounded-lg py-3 px-4 font-semibold text-white transition-opacity disabled:opacity-70 flex items-center justify-center gap-2"
          style={{ backgroundColor: '#D97706' }}
        >
          {isGoingLive ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Activating…
            </>
          ) : (
            <>
              <Check className="w-4 h-4" />
              Go Live
            </>
          )}
        </button>
        <p className="text-xs text-center mt-2" style={{ color: '#78716C' }}>
          Members can start giving and receiving briqs in Teams immediately.
        </p>
      </div>
    </div>
  );
}
