'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { setChannel } from '@/app/admin/wizard/actions';

interface GraphChannel {
  id: string;
  displayName: string;
}

interface Props {
  groupId: string;
  onNext: () => void;
}

export default function StepPickChannel({ groupId, onNext }: Props) {
  const [teamId, setTeamId] = useState('');
  const [channels, setChannels] = useState<GraphChannel[]>([]);
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
  const [isLoadingChannels, setIsLoadingChannels] = useState(false);
  const [channelError, setChannelError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  async function handleLoadChannels() {
    if (!teamId.trim()) return;
    setIsLoadingChannels(true);
    setChannelError(null);
    setChannels([]);
    setSelectedChannelId(null);
    try {
      const res = await fetch(`/api/channels?teamId=${encodeURIComponent(teamId.trim())}`);
      if (!res.ok) {
        if (res.status === 500) {
          setChannelError('Unable to load channels. Make sure the bot is added to this team and try again.');
        } else {
          setChannelError('Failed to load channels. Please check the Team ID and try again.');
        }
        return;
      }
      const data: GraphChannel[] = await res.json();
      if (data.length === 0) {
        setChannelError('No channels found in this team. The bot may not have access.');
      } else {
        setChannels(data);
      }
    } catch {
      setChannelError('Failed to load channels. Please check the Team ID and try again.');
    } finally {
      setIsLoadingChannels(false);
    }
  }

  async function handleNext() {
    if (!selectedChannelId) {
      setServerError('Please select a channel before continuing.');
      return;
    }
    setIsSubmitting(true);
    setServerError(null);
    try {
      await setChannel(groupId, selectedChannelId);
      onNext();
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold mb-1" style={{ color: '#1C1917' }}>
          Select Channel
        </h2>
        <p className="text-sm" style={{ color: '#78716C' }}>
          Choose the Teams channel where community summaries will be posted.
        </p>
      </div>

      {/* Team ID input */}
      <div className="space-y-1.5">
        <Label htmlFor="team-id" className="text-xs font-semibold" style={{ color: '#1C1917' }}>
          Teams Team ID
        </Label>
        <div className="flex gap-2">
          <Input
            id="team-id"
            type="text"
            placeholder="e.g., 19:abc123..."
            value={teamId}
            onChange={(e) => setTeamId(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleLoadChannels()}
          />
          <Button
            type="button"
            variant="outline"
            onClick={handleLoadChannels}
            disabled={isLoadingChannels || !teamId.trim()}
          >
            {isLoadingChannels ? 'Loading…' : 'Load Channels'}
          </Button>
        </div>
        <p className="text-xs" style={{ color: '#78716C' }}>
          Find this in the Teams app: right-click your team, select "Get link to team," then copy the groupId from the URL.
        </p>
      </div>

      {channelError && (
        <div className="rounded-lg border p-3" style={{ borderColor: '#D97706', backgroundColor: '#FEF3C7' }}>
          <p className="text-sm" style={{ color: '#1C1917' }}>
            {channelError === 'Unable to load channels. Make sure the bot is added to this team and try again.'
              ? "The bot isn't in that channel yet. Add Briq to the channel first, then retry."
              : channelError}
          </p>
        </div>
      )}

      {/* Channel list */}
      {channels.length > 0 && (
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold" style={{ color: '#1C1917' }}>
            Select a Channel
          </Label>
          <div className="border rounded-lg overflow-hidden" style={{ borderColor: '#E7E3DC' }}>
            {channels.map((channel) => (
              <label
                key={channel.id}
                className="flex items-center gap-3 px-4 py-3 cursor-pointer border-b last:border-b-0"
                style={{
                  borderColor: '#E7E3DC',
                  backgroundColor: selectedChannelId === channel.id ? '#FEF3C7' : 'transparent',
                }}
              >
                <input
                  type="radio"
                  name="channel"
                  value={channel.id}
                  checked={selectedChannelId === channel.id}
                  onChange={() => setSelectedChannelId(channel.id)}
                  className="accent-amber-600"
                />
                <span className="text-sm" style={{ color: '#1C1917' }}>
                  {channel.displayName}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      {serverError && (
        <p className="text-sm" style={{ color: '#DC2626' }}>
          {serverError}
        </p>
      )}

      <div className="pt-2">
        <Button
          type="button"
          onClick={handleNext}
          disabled={isSubmitting || !selectedChannelId}
          className="w-full"
          style={{
            backgroundColor: selectedChannelId ? '#D97706' : undefined,
            color: selectedChannelId ? '#fff' : undefined,
            border: 'none',
          }}
        >
          {isSubmitting ? 'Saving…' : 'Next: Configure Summary'}
        </Button>
      </div>
    </div>
  );
}
