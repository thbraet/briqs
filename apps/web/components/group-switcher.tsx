'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface Group {
  id: string;
  name: string;
}

interface GroupSwitcherProps {
  groups: Group[];
  selectedGroupId: string;
}

export function GroupSwitcher({ groups, selectedGroupId }: GroupSwitcherProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Hidden when user is in exactly one group (UI-SPEC D-07)
  if (groups.length <= 1) return null;

  function handleGroupChange(groupId: string | null) {
    if (!groupId) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set('group', groupId);
    router.push(`?${params.toString()}`);
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px' }}>
      <span
        style={{
          fontSize: '12px',
          fontWeight: 600,
          color: 'var(--color-muted)',
        }}
      >
        Group
      </span>
      <Select value={selectedGroupId} onValueChange={handleGroupChange}>
        <SelectTrigger aria-label="Select group">
          <SelectValue placeholder="Select a group" />
        </SelectTrigger>
        <SelectContent>
          {groups.map((group) => (
            <SelectItem key={group.id} value={group.id}>
              {group.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
