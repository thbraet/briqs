'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Hash, Loader2 } from 'lucide-react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { updateChannel } from '@/app/admin/settings/actions';

interface ChannelOption {
  id: string;
  displayName: string;
}

interface ChannelSectionProps {
  groupId: string;
  currentChannelId: string | null;
}

export function ChannelSection({ groupId, currentChannelId }: ChannelSectionProps) {
  const [loading, setLoading] = useState(false);
  const [channels, setChannels] = useState<ChannelOption[]>([]);
  const [showPicker, setShowPicker] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(currentChannelId);
  const [saving, setSaving] = useState(false);

  async function loadChannels() {
    setLoading(true);
    try {
      const res = await fetch('/api/channels');
      if (!res.ok) throw new Error('Failed to load channels');
      const data = (await res.json()) as ChannelOption[];
      setChannels(data);
      setShowPicker(true);
    } catch {
      toast.error("Couldn't load channels. Make sure Briq is added to the channel and try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSelect(channelId: string) {
    setSaving(true);
    try {
      await updateChannel(groupId, channelId);
      setSelectedId(channelId);
      setShowPicker(false);
      toast.success('Channel updated.', {
        style: { background: '#F0FDF4', color: '#16A34A' },
      });
    } catch {
      toast.error("Changes couldn't be saved. Try again, or reload the page.");
    } finally {
      setSaving(false);
    }
  }

  const currentChannelName =
    channels.find((c) => c.id === selectedId)?.displayName ?? selectedId;

  return (
    <Card id="channel">
      <CardHeader className="border-b">
        <CardTitle>Channel</CardTitle>
        <CardDescription>
          The Teams channel where community summaries are posted.
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-4">
        {/* Current channel display */}
        <div className="flex items-center gap-3 mb-4">
          <Hash size={16} aria-hidden="true" style={{ color: 'var(--color-muted)' }} />
          {selectedId ? (
            <span className="text-sm font-medium">
              {currentChannelName ?? selectedId}
            </span>
          ) : (
            <span className="text-sm" style={{ color: 'var(--color-muted)' }}>
              No channel configured
            </span>
          )}
        </div>

        {!showPicker ? (
          <Button
            variant="outline"
            size="sm"
            onClick={loadChannels}
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                Loading…
              </>
            ) : (
              'Change Channel'
            )}
          </Button>
        ) : (
          <div className="flex flex-col gap-2">
            {channels.length === 0 ? (
              <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
                No channels found. Make sure Briq is added to a channel first.
              </p>
            ) : (
              <ul className="flex flex-col gap-1 max-h-48 overflow-y-auto">
                {channels.map((ch) => (
                  <li key={ch.id}>
                    <button
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors text-left"
                      style={{
                        backgroundColor:
                          selectedId === ch.id ? 'var(--color-accent-surface)' : 'transparent',
                        color:
                          selectedId === ch.id ? 'var(--color-accent)' : 'var(--color-text)',
                      }}
                      onClick={() => handleSelect(ch.id)}
                      disabled={saving}
                      aria-label={`Select channel ${ch.displayName}`}
                    >
                      <Hash size={14} aria-hidden="true" />
                      {ch.displayName}
                      {saving && selectedId !== ch.id && null}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Button
              variant="outline"
              size="sm"
              className="w-fit mt-1"
              onClick={() => setShowPicker(false)}
            >
              Cancel
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
