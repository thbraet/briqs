'use client';

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { addMembers } from '@/app/admin/wizard/actions';

interface GraphUser {
  id: string;
  displayName: string;
  email: string;
}

interface Props {
  groupId: string;
  onNext: () => void;
}

export default function StepAddUsers({ groupId, onNext }: Props) {
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GraphUser[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<GraphUser[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query || query.trim().length < 2) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`/api/users/search?q=${encodeURIComponent(query)}`);
        if (res.ok) {
          const data: GraphUser[] = await res.json();
          // Filter out already-selected users
          setSearchResults(data.filter((u) => !selectedUsers.some((s) => s.id === u.id)));
          setShowDropdown(true);
        }
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, selectedUsers]);

  function addUser(user: GraphUser) {
    setSelectedUsers((prev) => [...prev, user]);
    setQuery('');
    setSearchResults([]);
    setShowDropdown(false);
  }

  function removeUser(userId: string) {
    setSelectedUsers((prev) => prev.filter((u) => u.id !== userId));
  }

  async function handleNext() {
    setIsSubmitting(true);
    setServerError(null);
    try {
      if (selectedUsers.length > 0) {
        await addMembers(groupId, selectedUsers.map((u) => u.id));
      }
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
          Add Members
        </h2>
        <p className="text-sm" style={{ color: '#78716C' }}>
          Search for people in your organisation to add to this group. You can add more later.
        </p>
      </div>

      {/* User search */}
      <div className="space-y-1.5 relative">
        <Label htmlFor="user-search" className="text-xs font-semibold" style={{ color: '#1C1917' }}>
          Search by name or email
        </Label>
        <Input
          id="user-search"
          type="text"
          placeholder="Start typing a name or email…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => searchResults.length > 0 && setShowDropdown(true)}
          autoComplete="off"
        />
        {isSearching && (
          <p className="text-xs" style={{ color: '#78716C' }}>Searching…</p>
        )}

        {/* Dropdown results */}
        {showDropdown && (
          <div
            className="absolute z-10 w-full rounded-lg border shadow-md mt-1"
            style={{ backgroundColor: '#FAFAF7', borderColor: '#E7E3DC' }}
          >
            {searchResults.length === 0 ? (
              <p className="px-3 py-2 text-sm" style={{ color: '#78716C' }}>
                No matching user found. Try their full display name.
              </p>
            ) : (
              <ul>
                {searchResults.map((user) => (
                  <li key={user.id}>
                    <button
                      type="button"
                      onClick={() => addUser(user)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-gray-100 flex flex-col"
                      style={{ color: '#1C1917' }}
                    >
                      <span className="font-medium">{user.displayName}</span>
                      <span className="text-xs" style={{ color: '#78716C' }}>{user.email}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Selected members */}
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold" style={{ color: '#1C1917' }}>
          Selected Members ({selectedUsers.length})
        </Label>

        {selectedUsers.length === 0 ? (
          <p className="text-sm py-4 text-center" style={{ color: '#78716C' }}>
            No members yet. Add people from your organisation to get started.
          </p>
        ) : (
          <div className="border rounded-lg overflow-hidden" style={{ borderColor: '#E7E3DC' }}>
            <table className="w-full text-sm">
              <thead>
                <tr style={{ backgroundColor: '#F0EDE8' }}>
                  <th className="text-left px-3 py-2 text-xs font-semibold" style={{ color: '#1C1917' }}>Name</th>
                  <th className="text-left px-3 py-2 text-xs font-semibold" style={{ color: '#1C1917' }}>Email</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {selectedUsers.map((user) => (
                  <tr key={user.id} className="border-t" style={{ borderColor: '#E7E3DC' }}>
                    <td className="px-3 py-2" style={{ color: '#1C1917' }}>{user.displayName}</td>
                    <td className="px-3 py-2" style={{ color: '#78716C' }}>{user.email}</td>
                    <td className="px-3 py-2 text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => removeUser(user.id)}
                        style={{ color: '#DC2626', borderColor: '#DC2626' }}
                      >
                        Remove
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {serverError && (
        <p className="text-sm" style={{ color: '#DC2626' }}>
          {serverError}
        </p>
      )}

      <div className="pt-2">
        <Button
          type="button"
          onClick={handleNext}
          disabled={isSubmitting}
          className="w-full"
          style={{ backgroundColor: '#D97706', color: '#fff', border: 'none' }}
        >
          {isSubmitting ? 'Saving…' : 'Next: Select Channel'}
        </Button>
      </div>
    </div>
  );
}
