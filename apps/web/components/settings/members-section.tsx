'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Loader2, UserPlus } from 'lucide-react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { removeMember } from '@/app/admin/settings/actions';

interface Member {
  userId: string;
  displayName: string;
  email: string | null;
  role: 'admin' | 'member';
}

interface MembersSectionProps {
  groupId: string;
  currentUserId: string;
  members: Member[];
}

export function MembersSection({
  groupId,
  currentUserId,
  members: initialMembers,
}: MembersSectionProps) {
  const [members, setMembers] = useState<Member[]>(initialMembers);
  const [removeTarget, setRemoveTarget] = useState<Member | null>(null);
  const [removing, setRemoving] = useState(false);

  async function handleConfirmRemove() {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await removeMember(groupId, removeTarget.userId);
      setMembers((prev) => prev.filter((m) => m.userId !== removeTarget.userId));
      toast.success(`${removeTarget.displayName} removed from the group.`, {
        style: { background: '#F0FDF4', color: '#16A34A' },
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      toast.error(msg || "Changes couldn't be saved. Try again, or reload the page.");
    } finally {
      setRemoving(false);
      setRemoveTarget(null);
    }
  }

  return (
    <>
      <Card id="members">
        <CardHeader className="border-b">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Members</CardTitle>
              <CardDescription className="mt-1">
                Manage who has access to this group.
              </CardDescription>
            </div>
            {/* Add Members button — future: open user search sheet */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => toast.info('Add member feature coming soon.')}
              aria-label="Add members"
            >
              <UserPlus className="mr-2 h-4 w-4" aria-hidden="true" />
              Add Members
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {members.length === 0 ? (
            <div
              className="flex flex-col items-center justify-center py-12 text-center gap-2"
              style={{ color: 'var(--color-muted)' }}
            >
              <p className="text-sm font-medium">No members yet.</p>
              <p className="text-sm">Add people from your organisation to get started.</p>
            </div>
          ) : (
            <Table className="mt-2">
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="sr-only">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => {
                  const isSelf = member.userId === currentUserId;
                  return (
                    <TableRow key={member.userId}>
                      <TableCell>
                        <span className="font-medium">{member.displayName}</span>
                        {isSelf && (
                          <Badge
                            variant="outline"
                            className="ml-2 text-xs"
                            style={{ color: 'var(--color-muted)' }}
                          >
                            You
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell style={{ color: 'var(--color-muted)' }}>
                        {member.email ?? '—'}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={member.role === 'admin' ? 'default' : 'secondary'}
                          className="capitalize"
                        >
                          {member.role}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {!isSelf && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setRemoveTarget(member)}
                            style={{ color: '#DC2626', borderColor: '#DC2626' }}
                            aria-label={`Remove ${member.displayName} from group`}
                          >
                            Remove
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Remove Member confirmation dialog */}
      <AlertDialog
        open={!!removeTarget}
        onOpenChange={(open) => { if (!open) setRemoveTarget(null); }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Remove {removeTarget?.displayName} from this group?
            </AlertDialogTitle>
            <AlertDialogDescription>
              They&apos;ll lose access to the dashboard and won&apos;t earn briqs from future
              activity. Their existing balance is not affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleConfirmRemove}
              disabled={removing}
            >
              {removing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  Removing…
                </>
              ) : (
                'Remove Member'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
